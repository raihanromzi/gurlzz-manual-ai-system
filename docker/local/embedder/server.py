"""OpenAI-compatible /v1/embeddings for the local all-MiniLM-L6-v2 model.

Runs the BERT forward pass in numpy, so the image needs no torch or transformers.
Pipeline matches the model's sentence-transformers config: BERT encoder, then
mean pooling over real tokens, then L2 normalization. Output is 384 dimensions.

Privacy: request text is never logged. Only counts and timings are logged.
"""

import json
import logging
import math
import os
import struct
import time
import unicodedata
from pathlib import Path
from typing import List, Optional, Union

import numpy as np
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

MODEL_DIR = Path(os.environ.get("EMBED_MODEL_DIR", "/models/all-MiniLM-L6-v2"))
MODEL_NAME = os.environ.get("EMBED_MODEL_NAME", "all-MiniLM-L6-v2")
MAX_SEQ = 256  # sentence_bert_config.json: max_seq_length
MAX_BATCH = 256
MAX_WORD_CHARS = 100

log = logging.getLogger("embedder")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")


def load_safetensors(path: Path) -> dict:
    """Read float32 tensors from a safetensors file without the safetensors package."""
    with open(path, "rb") as f:
        header_len = struct.unpack("<Q", f.read(8))[0]
        header = json.loads(f.read(header_len))
        data = f.read()
    tensors = {}
    for name, meta in header.items():
        if name == "__metadata__" or meta["dtype"] != "F32":
            continue
        start, end = meta["data_offsets"]
        tensors[name] = np.frombuffer(data, dtype="<f4", count=(end - start) // 4, offset=start).reshape(
            meta["shape"]
        )
    return tensors


def is_punctuation(ch: str) -> bool:
    cp = ord(ch)
    if 33 <= cp <= 47 or 58 <= cp <= 64 or 91 <= cp <= 96 or 123 <= cp <= 126:
        return True
    return unicodedata.category(ch).startswith("P")


class WordPieceTokenizer:
    """BERT uncased tokenizer: lowercase, strip accents, split punctuation, greedy WordPiece."""

    def __init__(self, vocab_path: Path):
        with open(vocab_path, encoding="utf-8") as f:
            self.vocab = {line.rstrip("\n"): i for i, line in enumerate(f)}
        self.unk = self.vocab["[UNK]"]
        self.cls = self.vocab["[CLS]"]
        self.sep = self.vocab["[SEP]"]

    @staticmethod
    def basic(text: str) -> List[str]:
        text = unicodedata.normalize("NFD", text.lower())
        text = "".join(c for c in text if unicodedata.category(c) != "Mn")
        tokens: List[str] = []
        for word in text.split():
            buf = ""
            for ch in word:
                if is_punctuation(ch):
                    if buf:
                        tokens.append(buf)
                        buf = ""
                    tokens.append(ch)
                else:
                    buf += ch
            if buf:
                tokens.append(buf)
        return tokens

    def wordpiece(self, token: str) -> List[int]:
        if len(token) > MAX_WORD_CHARS:
            return [self.unk]
        pieces: List[int] = []
        start = 0
        while start < len(token):
            end = len(token)
            found = None
            while start < end:
                sub = token[start:end]
                if start > 0:
                    sub = "##" + sub
                if sub in self.vocab:
                    found = self.vocab[sub]
                    break
                end -= 1
            if found is None:
                return [self.unk]
            pieces.append(found)
            start = end
        return pieces

    def encode(self, text: str) -> List[int]:
        pieces: List[int] = []
        for token in self.basic(text):
            pieces.extend(self.wordpiece(token))
        return [self.cls] + pieces[: MAX_SEQ - 2] + [self.sep]


def erf(x: np.ndarray) -> np.ndarray:
    """Abramowitz-Stegun 7.1.26 approximation, absolute error below 1.5e-7."""
    sign = np.sign(x)
    a = np.abs(x)
    t = 1.0 / (1.0 + 0.3275911 * a)
    poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t
    return sign * (1.0 - poly * np.exp(-a * a))


def gelu(x: np.ndarray) -> np.ndarray:
    return 0.5 * x * (1.0 + erf(x / math.sqrt(2.0)))


def layer_norm(x: np.ndarray, weight: np.ndarray, bias: np.ndarray, eps: float = 1e-12) -> np.ndarray:
    mean = x.mean(axis=-1, keepdims=True)
    var = ((x - mean) ** 2).mean(axis=-1, keepdims=True)
    return (x - mean) / np.sqrt(var + eps) * weight + bias


class MiniLMEncoder:
    def __init__(self, model_dir: Path):
        cfg = json.loads((model_dir / "config.json").read_text())
        self.dim = cfg["hidden_size"]
        self.heads = cfg["num_attention_heads"]
        self.layers = cfg["num_hidden_layers"]
        self.head_dim = self.dim // self.heads
        self.w = load_safetensors(model_dir / "model.safetensors")
        self.tokenizer = WordPieceTokenizer(model_dir / "vocab.txt")

    def hidden_states(self, ids: List[int]) -> np.ndarray:
        w = self.w
        n = len(ids)
        x = (
            w["embeddings.word_embeddings.weight"][ids]
            + w["embeddings.position_embeddings.weight"][:n]
            + w["embeddings.token_type_embeddings.weight"][0]
        )
        x = layer_norm(x, w["embeddings.LayerNorm.weight"], w["embeddings.LayerNorm.bias"])
        scale = float(math.sqrt(self.head_dim))
        for i in range(self.layers):
            p = f"encoder.layer.{i}."
            q = self._split(x @ w[p + "attention.self.query.weight"].T + w[p + "attention.self.query.bias"], n)
            k = self._split(x @ w[p + "attention.self.key.weight"].T + w[p + "attention.self.key.bias"], n)
            v = self._split(x @ w[p + "attention.self.value.weight"].T + w[p + "attention.self.value.bias"], n)
            scores = q @ k.transpose(0, 2, 1) / scale
            scores = scores - scores.max(axis=-1, keepdims=True)
            probs = np.exp(scores)
            probs = probs / probs.sum(axis=-1, keepdims=True)
            ctx = (probs @ v).transpose(1, 0, 2).reshape(n, self.dim)
            attn = ctx @ w[p + "attention.output.dense.weight"].T + w[p + "attention.output.dense.bias"]
            x = layer_norm(attn + x, w[p + "attention.output.LayerNorm.weight"], w[p + "attention.output.LayerNorm.bias"])
            inter = gelu(x @ w[p + "intermediate.dense.weight"].T + w[p + "intermediate.dense.bias"])
            out = inter @ w[p + "output.dense.weight"].T + w[p + "output.dense.bias"]
            x = layer_norm(out + x, w[p + "output.LayerNorm.weight"], w[p + "output.LayerNorm.bias"])
        return x

    def _split(self, x: np.ndarray, n: int) -> np.ndarray:
        return x.reshape(n, self.heads, self.head_dim).transpose(1, 0, 2)

    def embed(self, text: str) -> np.ndarray:
        ids = self.tokenizer.encode(text)
        pooled = self.hidden_states(ids).mean(axis=0)  # mean over all real tokens (no padding here)
        norm = np.linalg.norm(pooled)
        return pooled / max(float(norm), 1e-12)


model = MiniLMEncoder(MODEL_DIR)
app = FastAPI(title="Local embedder", version="0.1.0")


class EmbeddingRequest(BaseModel):
    model: Optional[str] = None
    input: Union[str, List[str]]
    dimensions: Optional[int] = None
    encoding_format: Optional[str] = None


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "model": MODEL_NAME, "dimensions": model.dim}


@app.post("/v1/embeddings")
def embeddings(req: EmbeddingRequest) -> dict:
    texts = [req.input] if isinstance(req.input, str) else list(req.input)
    if not texts:
        raise HTTPException(status_code=400, detail="input must not be empty")
    if len(texts) > MAX_BATCH:
        raise HTTPException(status_code=400, detail=f"at most {MAX_BATCH} inputs per request")
    if any(not isinstance(t, str) for t in texts):
        raise HTTPException(status_code=400, detail="every input must be a string")
    if req.dimensions is not None and req.dimensions != model.dim:
        raise HTTPException(status_code=400, detail=f"this model outputs {model.dim} dimensions")
    if req.encoding_format not in (None, "float"):
        raise HTTPException(status_code=400, detail="only float encoding is supported")

    started = time.monotonic()
    data = []
    total_tokens = 0
    for index, text in enumerate(texts):
        total_tokens += len(model.tokenizer.encode(text))
        data.append({"object": "embedding", "index": index, "embedding": model.embed(text).astype(float).tolist()})
    log.info("embedded inputs=%d tokens=%d ms=%.0f", len(texts), total_tokens, (time.monotonic() - started) * 1000)
    return {
        "object": "list",
        "data": data,
        "model": MODEL_NAME,
        "usage": {"prompt_tokens": total_tokens, "total_tokens": total_tokens},
    }
