# Benchmark: Chatterbox on CPU

Machine: Intel Core i5-12400 (6 cores / 12 threads), 31 GB RAM, no GPU.
PyTorch 2.6.0 CPU, chatterbox-tts 0.1.7, 6 threads (PyTorch default). Voice cloned from
`voices/sample_female.flac`. Median of 3 runs after warm-up. Run with `cbx bench`.

"Speed" is seconds of compute per second of audio; lower is faster, and 1.0 is real time.

| Text | Turbo audio | Turbo time | Turbo speed | Standard audio | Standard time | Standard speed |
|---|---|---|---|---|---|---|
| Short (about 50 chars) | 2.9 s | 4.5 s | 1.55x | 2.9 s | 11.4 s | 3.90x |
| Medium (about 100 chars) | 9.5 s | 13.4 s | 1.42x | 8.4 s | 25.9 s | 3.10x |
| Long (about 270 chars) | 17.7 s | 26.4 s | 1.49x | 17.7 s | 59.6 s | 3.36x |

| One-time cost | Turbo | Standard |
|---|---|---|
| Model load | 7.1 s | 8.3 s |
| Voice prep (reference clip) | 3.2 s | 0.6 s |
| Peak RAM | 6.1 GB | 6.6 GB |
| Disk | about 3.0 GB | about 3.2 GB |

## CPU threads (Turbo, about 25 s of audio)

| Threads | Speed |
|---|---|
| 4 | 1.66x |
| 6 (default) | 1.47x |
| 12 | 1.91x |

Using all hyperthreads is slower. Keep the default.
