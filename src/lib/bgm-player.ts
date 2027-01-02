export type BgmPlaybackStatus =
  | "playing"
  | "paused"
  | "blocked"
  | "unavailable";

function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 0.25;
  return Math.max(0, Math.min(1, volume));
}

class LumoBgmPlayer {
  private audio: HTMLAudioElement | null = null;
  private currentSrc: string | null = null;
  private fadeTimerId: number | null = null;
  private status: BgmPlaybackStatus = "paused";
  private opSeq = 0;

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === "undefined") return null;
    if (!this.audio) {
      const el = new Audio();
      el.loop = true;
      el.preload = "none";
      el.volume = 0;
      this.audio = el;
    }
    return this.audio;
  }

  private cancelFade(): void {
    if (this.fadeTimerId !== null && typeof window !== "undefined") {
      window.clearInterval(this.fadeTimerId);
    }
    this.fadeTimerId = null;
  }

  private fadeTo(
    targetVolume: number,
    durationMs: number,
    onComplete?: () => void
  ): void {
    this.cancelFade();
    const el = this.audio;
    if (!el) {
      onComplete?.();
      return;
    }

    const safeTarget = clampVolume(targetVolume);
    const startVol = clampVolume(el.volume);

    if (
      durationMs <= 0 ||
      typeof window === "undefined" ||
      Math.abs(safeTarget - startVol) < 0.005
    ) {
      el.volume = safeTarget;
      onComplete?.();
      return;
    }

    const startTime = performance.now();
    this.fadeTimerId = window.setInterval(() => {
      if (!this.audio) {
        this.cancelFade();
        onComplete?.();
        return;
      }
      const elapsed = performance.now() - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      this.audio.volume = clampVolume(
        startVol + (safeTarget - startVol) * progress
      );
      if (progress >= 1) {
        this.cancelFade();
        this.audio.volume = safeTarget;
        onComplete?.();
      }
    }, 25);
  }

  private fadeOutAsync(durationMs: number, seq: number): Promise<boolean> {
    return new Promise((resolve) => {
      if (!this.audio || this.audio.paused || seq !== this.opSeq) {
        resolve(seq === this.opSeq);
        return;
      }
      this.fadeTo(0, durationMs, () => {
        if (seq !== this.opSeq) {
          resolve(false);
          return;
        }
        try {
          this.audio?.pause();
        } catch {
          // Ignore pause errors during teardown
        }
        resolve(true);
      });
    });
  }

  public async play(
    src: string | null,
    volume: number,
    fadeMs = 350
  ): Promise<BgmPlaybackStatus> {
    const seq = ++this.opSeq;
    if (!src || typeof window === "undefined") {
      this.stopAndClear();
      this.status = "unavailable";
      return this.status;
    }

    const el = this.ensureAudio();
    if (!el) {
      this.status = "unavailable";
      return this.status;
    }

    const safeVolume = clampVolume(volume);

    // Already playing the same track: just glide to the requested volume
    if (this.currentSrc === src && !el.paused) {
      this.status = "playing";
      this.fadeTo(safeVolume, Math.min(fadeMs, 220));
      return this.status;
    }

    // Track switch: gentle fade-out before replacing src
    if (this.currentSrc !== src) {
      if (this.currentSrc && !el.paused) {
        const shouldContinue = await this.fadeOutAsync(140, seq);
        if (!shouldContinue) return this.status;
      }
      this.currentSrc = src;
      el.src = src;
      el.loop = true;
      el.preload = "none";
      el.volume = 0;
      el.load();
    } else {
      el.volume = 0;
    }

    try {
      await el.play();
      if (seq !== this.opSeq) return this.status;
      this.status = "playing";
      this.fadeTo(safeVolume, fadeMs);
      return this.status;
    } catch (err) {
      if (seq !== this.opSeq) return this.status;
      const errName =
        err && typeof err === "object" && "name" in err
          ? String((err as { name?: unknown }).name)
          : "";
      if (errName === "NotAllowedError") {
        this.status = "blocked";
        return this.status;
      }
      if (errName === "AbortError") {
        return this.status;
      }
      this.status = "unavailable";
      return this.status;
    }
  }

  public setVolume(volume: number, fadeMs = 100): void {
    const safeVolume = clampVolume(volume);
    if (!this.audio || this.audio.paused) return;
    this.fadeTo(safeVolume, fadeMs);
  }

  public pause(fadeMs = 200): void {
    const seq = ++this.opSeq;
    if (!this.audio || this.audio.paused) {
      this.cancelFade();
      this.status = this.currentSrc ? "paused" : "unavailable";
      return;
    }
    this.fadeTo(0, fadeMs, () => {
      if (seq !== this.opSeq || !this.audio) return;
      try {
        this.audio.pause();
      } catch {
        // Ignore pause errors
      }
      this.status = "paused";
    });
  }

  public getStatus(): BgmPlaybackStatus {
    return this.status;
  }

  public stopAndClear(): void {
    this.cancelFade();
    if (!this.audio) return;
    try {
      this.audio.pause();
      this.audio.removeAttribute("src");
      this.audio.load();
    } catch {
      // Ignore cleanup errors
    }
    this.currentSrc = null;
  }

  public dispose(): void {
    this.opSeq += 1;
    this.stopAndClear();
    this.audio = null;
    this.status = "paused";
  }
}

export const bgmPlayer = new LumoBgmPlayer();
