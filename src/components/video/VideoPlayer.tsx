"use client";

import React, {
  useEffect,
  useRef,
  useState,
  useImperativeHandle,
  forwardRef,
  useCallback,
} from "react";
import Hls from "hls.js";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Settings,
  RotateCcw,
  ChevronRight,
  X,
  Layers,
  Sparkles,
  PictureInPicture2,
  RectangleHorizontal,
} from "lucide-react";
import { formatDuration } from "@/lib/utils";
import { VideoChapter, VideoHighlight } from "@/types";
import { loadImaSdk, VAST_TAG_URL } from "@/lib/ads";
import { getWatchProgress, saveWatchProgress } from "@/lib/watch-progress";

export interface VideoPlayerHandle {
  seekTo: (seconds: number) => void;
  play: () => void;
  pause: () => void;
  getCurrentTime: () => number;
  isPaused: () => boolean;
}

interface VideoPlayerProps {
  videoId?: string;
  src: string;
  poster?: string;
  autoPlay?: boolean;
  initialTime?: number;
  chapters?: VideoChapter[];
  highlights?: VideoHighlight[];
  onTimeChange?: (time: number) => void;
  onToggleChapters?: () => void;
  isTheaterMode?: boolean;
  onToggleTheater?: () => void;
  onToggleMiniPlayer?: () => void;
  adTagUrl?: string;
}

const VideoPlayer = forwardRef<VideoPlayerHandle, VideoPlayerProps>(
  (
    {
      videoId,
      src,
      poster,
      autoPlay = false,
      initialTime = 0,
      chapters = [],
      highlights = [],
      onTimeChange,
      onToggleChapters,
      isTheaterMode = false,
      onToggleTheater,
      onToggleMiniPlayer,
      adTagUrl,
    },
    ref
  ) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const hlsRef = useRef<Hls | null>(null);

    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(1);
    const [isMuted, setIsMuted] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [levels, setLevels] = useState<{ id: number; height: number; bitrate: number }[]>([]);
    const [currentLevel, setCurrentLevel] = useState<number>(-1); // -1 = Auto
    const [showSettings, setShowSettings] = useState(false);
    const [showChaptersDrawer, setShowChaptersDrawer] = useState(false);
    const [hoverTime, setHoverTime] = useState<number | null>(null);
    const [hoverPos, setHoverPos] = useState<number>(0);
    const [playbackError, setPlaybackError] = useState<string | null>(null);
    const hasRetriedRef = useRef(false);
    const lastSavedTimeRef = useRef(0);
    const adContainerRef = useRef<HTMLDivElement>(null);
    const [isAdPlaying, setIsAdPlaying] = useState(false);
    const [adReady, setAdReady] = useState(() => !(adTagUrl || VAST_TAG_URL));
    const effectiveAdTagUrl = (adTagUrl || VAST_TAG_URL || "").trim();

    // Expose seekTo method to parent components
    useImperativeHandle(ref, () => ({
      seekTo: (seconds: number) => {
        const video = videoRef.current;
        if (!video) return;
        video.currentTime = Math.max(0, Math.min(seconds, duration || video.duration));
        setCurrentTime(video.currentTime);
        if (video.paused) {
          video.play().catch(() => {});
          setIsPlaying(true);
        }
      },
      play: () => {
        videoRef.current?.play().catch(() => {});
        setIsPlaying(true);
      },
      pause: () => {
        videoRef.current?.pause();
        setIsPlaying(false);
      },
      getCurrentTime: () => videoRef.current?.currentTime || 0,
      isPaused: () => videoRef.current?.paused ?? true,
    }));

    // Google IMA SDK VAST Pre-Roll Ads ("Skip Ad in 5s")
    useEffect(() => {
      if (!effectiveAdTagUrl || !src) {
        setIsAdPlaying(false);
        setAdReady(true);
        return;
      }

      let cancelled = false;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let adsManager: any = null;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let adsLoader: any = null;
      setAdReady(false);

      const finishAd = () => {
        if (cancelled) return;
        setIsAdPlaying(false);
        setAdReady(true);
        try {
          adsManager?.destroy();
        } catch {}
        adsManager = null;
      };

      const fallbackTimer = window.setTimeout(finishAd, 3800);

      (async () => {
        const loaded = await loadImaSdk();
        if (cancelled || !loaded || !adContainerRef.current || !videoRef.current) {
          window.clearTimeout(fallbackTimer);
          finishAd();
          return;
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const ima = (window as unknown as { google?: { ima?: any } }).google?.ima;
        if (!ima) {
          window.clearTimeout(fallbackTimer);
          finishAd();
          return;
        }

        try {
          const adDisplayContainer = new ima.AdDisplayContainer(
            adContainerRef.current,
            videoRef.current
          );
          adDisplayContainer.initialize();

          adsLoader = new ima.AdsLoader(adDisplayContainer);

          adsLoader.addEventListener(
            ima.AdsManagerLoadedEvent.Type.ADS_MANAGER_LOADED,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (evt: any) => {
              if (cancelled) return;
              window.clearTimeout(fallbackTimer);

              const settings = new ima.AdsRenderingSettings();
              settings.restoreCustomPlaybackStateOnAdBreakComplete = true;
              adsManager = evt.getAdsManager(videoRef.current, settings);

              adsManager.addEventListener(ima.AdErrorEvent.Type.AD_ERROR, finishAd);
              adsManager.addEventListener(ima.AdEvent.Type.CONTENT_PAUSE_REQUESTED, () => {
                if (cancelled) return;
                setIsAdPlaying(true);
                videoRef.current?.pause();
              });
              adsManager.addEventListener(ima.AdEvent.Type.CONTENT_RESUME_REQUESTED, finishAd);
              adsManager.addEventListener(ima.AdEvent.Type.ALL_ADS_COMPLETED, finishAd);

              const rect = containerRef.current?.getBoundingClientRect();
              const w = Math.max(300, Math.floor(rect?.width || 640));
              const h = Math.max(180, Math.floor(rect?.height || 360));
              adsManager.init(w, h, ima.ViewMode.NORMAL);
              adsManager.start();
            },
            false
          );

          adsLoader.addEventListener(
            ima.AdErrorEvent.Type.AD_ERROR,
            () => {
              window.clearTimeout(fallbackTimer);
              finishAd();
            },
            false
          );

          const adsRequest = new ima.AdsRequest();
          adsRequest.adTagUrl = effectiveAdTagUrl;
          const rect = containerRef.current?.getBoundingClientRect();
          adsRequest.linearAdSlotWidth = Math.max(300, Math.floor(rect?.width || 640));
          adsRequest.linearAdSlotHeight = Math.max(180, Math.floor(rect?.height || 360));
          adsLoader.requestAds(adsRequest);
        } catch {
          window.clearTimeout(fallbackTimer);
          finishAd();
        }
      })();

      const handleResize = () => {
        if (!adsManager || !containerRef.current) return;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const ima = (window as unknown as { google?: { ima?: any } }).google?.ima;
        if (!ima) return;
        const rect = containerRef.current.getBoundingClientRect();
        adsManager.resize(
          Math.floor(rect.width),
          Math.floor(rect.height),
          document.fullscreenElement ? ima.ViewMode.FULLSCREEN : ima.ViewMode.NORMAL
        );
      };
      window.addEventListener("resize", handleResize);

      return () => {
        cancelled = true;
        window.clearTimeout(fallbackTimer);
        window.removeEventListener("resize", handleResize);
        try {
          adsManager?.destroy();
        } catch {}
        try {
          adsLoader?.destroy();
        } catch {}
      };
    }, [src, effectiveAdTagUrl]);

    // Initialize Video & HLS
    useEffect(() => {
      const video = videoRef.current;
      if (!video || !src || !adReady) return;

      hasRetriedRef.current = false;
      setPlaybackError(null);

      const isHlsStream = src.endsWith(".m3u8") || src.includes(".m3u8");

      if (isHlsStream && Hls.isSupported()) {
        const hls = new Hls({
          capLevelToPlayerSize: true,
          autoStartLoad: true,
        });

        hlsRef.current = hls;
        hls.loadSource(src);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
          const parsedLevels = data.levels.map((lvl, index) => ({
            id: index,
            height: lvl.height,
            bitrate: lvl.bitrate,
          }));
          setLevels(parsedLevels);
          if (autoPlay) {
            video.play().catch(() => {});
          }
        });

        hls.on(Hls.Events.LEVEL_SWITCHED, (_, data) => {
          setCurrentLevel(data.level);
        });

        return () => {
          hls.destroy();
          hlsRef.current = null;
        };
      } else if (video.canPlayType("application/vnd.apple.mpegurl") || !isHlsStream) {
        video.src = src;
        if (autoPlay) {
          video.play().catch(() => {});
        }
      }
    }, [src, autoPlay, adReady]);

    const togglePlay = useCallback(() => {
      const video = videoRef.current;
      if (!video) return;
      if (video.paused) {
        video.play().catch(() => {});
        setIsPlaying(true);
      } else {
        video.pause();
        setIsPlaying(false);
      }
    }, []);

    const toggleMute = useCallback(() => {
      const video = videoRef.current;
      if (!video) return;
      if (isMuted) {
        video.muted = false;
        setIsMuted(false);
        video.volume = volume > 0 ? volume : 0.5;
      } else {
        video.muted = true;
        setIsMuted(true);
      }
    }, [isMuted, volume]);

    const toggleFullscreen = useCallback(() => {
      const container = containerRef.current;
      if (!container) return;

      if (!document.fullscreenElement) {
        container.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
      } else {
        document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
      }
    }, []);

    // Global Hotkeys when player is in view
    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        const activeTag = (document.activeElement?.tagName || "").toLowerCase();
        if (activeTag === "input" || activeTag === "textarea") return;

        if (e.code === "Space" || e.key === "k") {
          e.preventDefault();
          togglePlay();
        } else if (e.key === "f") {
          e.preventDefault();
          toggleFullscreen();
        } else if (e.key === "t" || e.key === "T") {
          e.preventDefault();
          onToggleTheater?.();
        } else if (e.key === "i" || e.key === "I") {
          e.preventDefault();
          onToggleMiniPlayer?.();
        } else if (e.key === "m") {
          e.preventDefault();
          toggleMute();
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          if (videoRef.current) {
            videoRef.current.currentTime = Math.min(videoRef.current.duration, videoRef.current.currentTime + 5);
          }
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          if (videoRef.current) {
            videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 5);
          }
        } else if (e.key === "j") {
          e.preventDefault();
          if (videoRef.current) {
            videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
          }
        } else if (e.key === "l") {
          e.preventDefault();
          if (videoRef.current) {
            videoRef.current.currentTime = Math.min(videoRef.current.duration, videoRef.current.currentTime + 10);
          }
        }
      };

      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }, [togglePlay, toggleFullscreen, toggleMute, onToggleTheater, onToggleMiniPlayer]);

    const handleTimeUpdate = () => {
      const video = videoRef.current;
      if (!video) return;
      setCurrentTime(video.currentTime);
      if (onTimeChange) onTimeChange(video.currentTime);
      if (videoId && video.duration > 5 && Math.abs(video.currentTime - lastSavedTimeRef.current) >= 3) {
        lastSavedTimeRef.current = video.currentTime;
        saveWatchProgress(videoId, video.currentTime, video.duration);
      }
    };

    const handleLoadedMetadata = () => {
      const video = videoRef.current;
      if (!video) return;
      setDuration(video.duration);
      if (initialTime && initialTime > 0) {
        video.currentTime = initialTime;
      } else if (videoId) {
        const saved = getWatchProgress(videoId);
        if (saved && saved.time >= 3 && video.duration - saved.time > 6) {
          video.currentTime = saved.time;
          setCurrentTime(saved.time);
        }
      }
    };

    useEffect(() => {
      if (initialTime && initialTime > 0 && videoRef.current) {
        videoRef.current.currentTime = initialTime;
      }
    }, [initialTime]);

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
      const video = videoRef.current;
      if (!video) return;
      const seekTime = parseFloat(e.target.value);
      video.currentTime = seekTime;
      setCurrentTime(seekTime);
    };

    const handleMouseMoveTimeline = (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const pos = (e.clientX - rect.left) / rect.width;
      const clampedPos = Math.max(0, Math.min(1, pos));
      setHoverPos(clampedPos * 100);
      setHoverTime(clampedPos * (duration || 100));
    };

    const handleMouseLeaveTimeline = () => {
      setHoverTime(null);
    };

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const video = videoRef.current;
      if (!video) return;
      const newVol = parseFloat(e.target.value);
      video.volume = newVol;
      setVolume(newVol);
      setIsMuted(newVol === 0);
    };

    const handleQualityChange = (levelIndex: number) => {
      if (hlsRef.current) {
        hlsRef.current.currentLevel = levelIndex;
        setCurrentLevel(levelIndex);
        setShowSettings(false);
      }
    };

    return (
      <div
        ref={containerRef}
        className={`group relative flex aspect-video w-full items-center justify-center overflow-hidden bg-black select-none transition-all duration-300 ${
          isTheaterMode
            ? "rounded-none border-x-0 border-t-0 border-b border-zinc-900 max-h-[82vh] h-full"
            : "rounded-2xl border border-white/10 shadow-2xl"
        }`}
      >
        <video
          ref={videoRef}
          poster={poster}
          preload="metadata"
          playsInline
          className="h-full w-full object-contain cursor-pointer"
          onClick={togglePlay}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onPlay={() => {
            setIsPlaying(true);
            setPlaybackError(null);
          }}
          onPause={() => setIsPlaying(false)}
          onError={() => {
            const video = videoRef.current;
            const mediaErr = video?.error;

            if (mediaErr?.code === 2) {
              setPlaybackError("Network error: The storage server or video stream could not be reached.");
            } else if (mediaErr?.code === 3) {
              setPlaybackError("Decoding error: The video could not be decoded by your browser.");
            } else if (mediaErr?.code === 4) {
              setPlaybackError("Unable to play video: The media file was not found, storage access is restricted, or the codec is unsupported.");
            } else {
              setPlaybackError("Unable to load video stream.");
            }
          }}
        />

        {playbackError && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/90 p-6 text-center animate-in fade-in">
            <div className="h-12 w-12 rounded-full bg-white/10 flex items-center justify-center text-zinc-400 mb-3">
              <Play className="h-6 w-6 text-zinc-300 ml-0.5" />
            </div>
            <p className="text-sm font-semibold text-white mb-1.5">Playback Notice</p>
            <p className="text-xs text-zinc-400 max-w-md mb-4">{playbackError}</p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setPlaybackError(null);
                  hasRetriedRef.current = false;
                  if (videoRef.current) {
                    videoRef.current.load();
                    videoRef.current.play().catch(() => {});
                  }
                }}
                className="px-4 py-2 rounded-xl bg-white/15 text-white text-xs font-semibold hover:bg-white/25 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry
              </button>
              <a
                href={src}
                target="_blank"
                rel="noopener noreferrer"
                download
                className="px-4 py-2 rounded-xl bg-white text-black text-xs font-bold hover:bg-zinc-200 transition-colors shadow-lg"
              >
                Download or Open Original Video
              </a>
            </div>
          </div>
        )}

        {/* Google IMA VAST Ad Overlay */}
        <div
          ref={adContainerRef}
          className={`absolute inset-0 z-40 ${isAdPlaying ? "pointer-events-auto" : "pointer-events-none opacity-0"}`}
        />

        {/* Control Overlay */}
        {!isAdPlaying && (
        <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 p-3 sm:p-4">
          {/* Center Big Play Button on Pause */}
          {!isPlaying && (
            <button
              onClick={togglePlay}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/65 hover:bg-black/85 backdrop-blur-md text-white p-4 shadow-2xl hover:scale-105 transition-all cursor-pointer"
              aria-label="Play video"
            >
              <Play className="h-7 w-7 fill-white translate-x-0.5" />
            </button>
          )}

          {/* Bottom Bar */}
          <div className="flex flex-col gap-2.5">
            {/* YouTube-Style Segmented Timeline with Chapter Gaps and Hover Preview */}
            <div
              className="group/timeline relative w-full h-4 flex items-center cursor-pointer select-none py-1"
              onMouseMove={handleMouseMoveTimeline}
              onMouseLeave={handleMouseLeaveTimeline}
            >
              {/* Hover Tooltip with Chapter Title and Most Watched Indicator */}
              {hoverTime !== null && (
                <div
                  className="absolute bottom-6 -translate-x-1/2 bg-[#111111]/95 backdrop-blur-md border border-white/[0.1] px-2.5 py-1.5 rounded-lg text-xs text-white pointer-events-none shadow-2xl z-30 flex flex-col items-center gap-0.5"
                  style={{ left: `${hoverPos}%` }}
                >
                  {hoverTime >= 480 && hoverTime <= 680 && (
                    <span className="text-[9px] font-sans font-extrabold uppercase tracking-wider bg-white text-black px-2 py-0.5 rounded-full mb-0.5 shadow-sm">
                      Most watched
                    </span>
                  )}
                  <span className="font-mono text-xs font-semibold tabular-nums">{formatDuration(Math.floor(hoverTime))}</span>
                  {chapters.length > 0 && (
                    <span className="text-[10px] text-zinc-400 max-w-[160px] truncate">
                      {(chapters.slice().reverse().find((c) => hoverTime >= c.seconds) || chapters[0]).title}
                    </span>
                  )}
                </div>
              )}

              {/* Segmented Timeline Track (YouTube Style with 2px gaps between chapters) */}
              {duration > 0 && chapters.length > 0 ? (
                <div className="absolute inset-x-0 h-[3px] group-hover/timeline:h-[5px] flex gap-[2px] transition-all duration-150 pointer-events-none z-10">
                  {chapters.map((ch, idx) => {
                    const nextChapter = chapters[idx + 1];
                    const chStart = ch.seconds;
                    const chEnd = nextChapter ? nextChapter.seconds : duration || 100;
                    const chDuration = Math.max(0.1, chEnd - chStart);
                    const totalDuration = duration || 100;
                    const widthPercent = (chDuration / totalDuration) * 100;

                    let fillPercent = 0;
                    if (currentTime >= chEnd) {
                      fillPercent = 100;
                    } else if (currentTime > chStart) {
                      fillPercent = Math.min(100, Math.max(0, ((currentTime - chStart) / chDuration) * 100));
                    }

                    return (
                      <div
                        key={ch.id}
                        className="relative h-full bg-white/25 overflow-hidden rounded-full"
                        style={{ width: `${widthPercent}%` }}
                      >
                        <div
                          className="h-full bg-white transition-[width] duration-75"
                          style={{ width: `${fillPercent}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="absolute inset-x-0 h-[3px] group-hover/timeline:h-[5px] bg-white/25 rounded-full overflow-hidden pointer-events-none z-10 transition-all duration-150">
                  <div
                    className="h-full bg-white"
                    style={{ width: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }}
                  />
                </div>
              )}

              {/* Current playhead thumb indicator on hover */}
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full bg-white shadow-lg pointer-events-none transition-transform scale-0 group-hover/timeline:scale-100 z-20"
                style={{ left: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }}
              />

              {/* Invisible range input for smooth scrub interaction */}
              <input
                type="range"
                min={0}
                max={duration || 100}
                value={currentTime}
                onChange={handleSeek}
                className="w-full h-full opacity-0 cursor-pointer absolute inset-0 z-30"
              />
            </div>

            <div className="flex items-center justify-between gap-2 text-white text-xs">
              {/* Left Pill Controls */}
              <div className="flex items-center gap-2 min-w-0">
                <button
                  onClick={togglePlay}
                  className="h-9 w-9 flex items-center justify-center rounded-lg bg-black/55 hover:bg-black/75 backdrop-blur-md text-white transition-colors cursor-pointer shrink-0"
                  aria-label={isPlaying ? "Pause" : "Play"}
                >
                  {isPlaying ? <Pause className="h-4 w-4 fill-white" /> : <Play className="h-4 w-4 fill-white translate-x-0.5" />}
                </button>

                {/* Volume Control (expands on speaker hover with custom slider) */}
                <div className="group/volume h-9 flex items-center px-2.5 rounded-lg bg-black/55 hover:bg-black/75 backdrop-blur-md transition-all duration-200 shrink-0">
                  <button
                    onClick={toggleMute}
                    className="hover:text-zinc-200 cursor-pointer flex items-center justify-center"
                    title="Mute (M)"
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX className="h-4 w-4 text-zinc-400" />
                    ) : (
                      <Volume2 className="h-4 w-4 text-white" />
                    )}
                  </button>
                  <div className="w-0 opacity-0 overflow-hidden group-hover/volume:w-[76px] group-hover/volume:px-1.5 group-hover/volume:opacity-100 group-hover/volume:ml-1.5 transition-all duration-200 ease-out flex items-center h-6">
                    <div className="relative w-16 h-1 bg-white/25 rounded-full flex-shrink-0">
                      <div
                        className="absolute left-0 top-0 h-full bg-white rounded-full"
                        style={{ width: `${(isMuted ? 0 : volume) * 100}%` }}
                      />
                      <div
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3 w-3 rounded-full bg-white shadow-sm pointer-events-none"
                        style={{ left: `${(isMuted ? 0 : volume) * 100}%` }}
                      />
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={isMuted ? 0 : volume}
                        onChange={handleVolumeChange}
                        aria-label="Volume"
                        className="absolute -inset-y-2 inset-x-0 w-full opacity-0 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* Time */}
                <div className="h-9 flex items-center gap-1 px-3.5 rounded-lg bg-black/55 backdrop-blur-md text-[11px] font-medium text-white tabular-nums shrink-0">
                  <span>{formatDuration(Math.floor(currentTime))}</span>
                  <span className="text-white/50">/</span>
                  <span className="text-white/80">{formatDuration(Math.floor(duration))}</span>
                </div>

                {/* Active Chapter */}
                {chapters.length > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowChaptersDrawer((prev) => !prev);
                      if (onToggleChapters) onToggleChapters();
                    }}
                    className="hidden sm:inline-flex h-9 items-center gap-1 px-3.5 rounded-lg bg-black/55 hover:bg-black/75 backdrop-blur-md text-xs text-white font-medium transition-colors cursor-pointer group/chap min-w-0"
                    title="Click to view chapters"
                  >
                    <span className="truncate max-w-[140px] md:max-w-[220px]">
                      {(chapters.slice().reverse().find((c) => currentTime >= c.seconds) || chapters[0]).title}
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-white/70 group-hover/chap:text-white group-hover/chap:translate-x-0.5 transition-all flex-shrink-0" />
                  </button>
                )}
              </div>

              {/* Right Controls */}
              <div className="h-9 flex items-center gap-1 px-1.5 rounded-lg bg-black/55 backdrop-blur-md relative shrink-0">
                <button
                  onClick={() => {
                    if (videoRef.current) videoRef.current.currentTime -= 10;
                  }}
                  className="h-7 w-7 flex items-center justify-center rounded-md hover:bg-white/15 text-white/90 hover:text-white transition-colors cursor-pointer"
                  title="Rewind 10s (J)"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>

                {levels.length > 0 && (
                  <div className="relative">
                    <button
                      onClick={() => setShowSettings(!showSettings)}
                      className={`h-7 w-7 flex items-center justify-center rounded-md hover:bg-white/15 transition-colors cursor-pointer ${
                        showSettings ? "bg-white/15 text-white" : "text-white/90 hover:text-white"
                      }`}
                      title="Playback Quality"
                    >
                      <Settings className="h-4 w-4" />
                    </button>

                    {showSettings && (
                      <div className="absolute right-0 bottom-10 bg-[#111111]/95 backdrop-blur-md border border-white/[0.08] rounded-xl p-1.5 space-y-1 shadow-2xl flex flex-col w-32 z-50">
                        <button
                          onClick={() => handleQualityChange(-1)}
                          className={`text-left px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                            currentLevel === -1 ? "bg-white/[0.12] text-white font-semibold" : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
                          }`}
                        >
                          Auto
                        </button>
                        {levels.map((lvl) => (
                          <button
                            key={lvl.id}
                            onClick={() => handleQualityChange(lvl.id)}
                            className={`text-left px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                              currentLevel === lvl.id ? "bg-white/[0.12] text-white font-semibold" : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
                            }`}
                          >
                            {lvl.height}p
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Miniplayer */}
                <button
                  type="button"
                  onClick={() => {
                    if (onToggleMiniPlayer) {
                      onToggleMiniPlayer();
                    } else if (videoRef.current && document.pictureInPictureEnabled) {
                      if (document.pictureInPictureElement) {
                        document.exitPictureInPicture().catch(() => {});
                      } else {
                        videoRef.current.requestPictureInPicture().catch(() => {});
                      }
                    }
                  }}
                  className="h-7 w-7 flex items-center justify-center rounded-md hover:bg-white/15 text-white/90 hover:text-white transition-colors cursor-pointer"
                  title="Miniplayer (i)"
                >
                  <PictureInPicture2 className="h-4 w-4" />
                </button>

                {/* Theater Mode */}
                {onToggleTheater && (
                  <button
                    type="button"
                    onClick={onToggleTheater}
                    className={`h-7 w-7 flex items-center justify-center rounded-md hover:bg-white/15 transition-colors cursor-pointer ${
                      isTheaterMode ? "text-white" : "text-white/80 hover:text-white"
                    }`}
                    title={isTheaterMode ? "Default view (t)" : "Theater mode (t)"}
                  >
                    <RectangleHorizontal className="h-4 w-4" />
                  </button>
                )}

                <button
                  onClick={toggleFullscreen}
                  className="h-7 w-7 flex items-center justify-center rounded-md hover:bg-white/15 text-white/90 hover:text-white transition-colors cursor-pointer"
                  title="Fullscreen (F)"
                >
                  {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>
        )}

        {/* In-Player YouTube Chapters & Most Watched Drawer */}
        {showChaptersDrawer && chapters.length > 0 && (
          <div
            className="absolute inset-y-0 right-0 w-80 max-w-[85%] bg-black/95 backdrop-blur-xl border-l border-white/10 z-40 flex flex-col p-4 shadow-2xl animate-in slide-in-from-right duration-250 select-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800/80 mb-3">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-zinc-300" />
                <h3 className="font-bold text-white text-sm">Chapters</h3>
                <span className="text-zinc-500 text-xs">({chapters.length})</span>
              </div>
              <button
                onClick={() => setShowChaptersDrawer(false)}
                className="p-1 rounded-full text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
                title="Close chapters"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Most Watched Part Highlight Card */}
            {highlights.length > 0 && (
              <div
                onClick={() => {
                  const seekTime = highlights[1]?.startTime || 525;
                  const video = videoRef.current;
                  if (video) {
                    video.currentTime = seekTime;
                    setCurrentTime(seekTime);
                    if (video.paused) video.play().catch(() => {});
                  }
                }}
                className="mb-3 p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-7 w-7 rounded-lg bg-white text-black flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                    <Play className="h-3 w-3 fill-black ml-0.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] font-extrabold uppercase tracking-wider bg-white text-black px-1.5 py-0.2 rounded">
                        Most watched
                      </span>
                      <span className="font-mono text-xs font-bold text-white">
                        {formatDuration(highlights[1]?.startTime || 525)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300 truncate mt-0.5 group-hover:text-white font-medium">
                      {highlights[1]?.title || chapters[2]?.title}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-3.5 w-3.5 text-zinc-400 group-hover:text-white group-hover:translate-x-0.5 transition-all flex-shrink-0" />
              </div>
            )}

            {/* Vertical Chapters List */}
            <div className="flex-1 space-y-2 overflow-y-auto pr-1">
              {chapters.map((ch, idx) => {
                const isActive =
                  currentTime >= ch.seconds &&
                  (idx === chapters.length - 1 || currentTime < chapters[idx + 1].seconds);

                return (
                  <button
                    key={ch.id}
                    onClick={() => {
                      const video = videoRef.current;
                      if (video) {
                        video.currentTime = ch.seconds;
                        setCurrentTime(ch.seconds);
                        if (video.paused) video.play().catch(() => {});
                      }
                    }}
                    className={`w-full flex items-center gap-2.5 p-2 rounded-xl text-left transition-all cursor-pointer border ${
                      isActive
                        ? "bg-white/15 border-white text-white shadow-md scale-[1.01]"
                        : "bg-zinc-900/60 border-zinc-800/60 text-zinc-300 hover:bg-zinc-900 hover:border-zinc-700 hover:text-white"
                    }`}
                  >
                    <div className="relative aspect-video w-20 flex-shrink-0 rounded-lg overflow-hidden bg-zinc-800">
                      <img src={ch.thumbnailUrl} alt={ch.title} className="h-full w-full object-cover" />
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                        <Play className="h-3.5 w-3.5 fill-white" />
                      </div>
                      <span className="absolute bottom-1 right-1 rounded bg-black/90 px-1 text-[9px] font-mono font-bold text-white">
                        {formatDuration(ch.seconds)}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-zinc-400">
                          {formatDuration(ch.seconds)}
                        </span>
                        {idx === 2 && (
                          <span className="text-[9px] font-extrabold uppercase bg-white text-black px-1.5 py-0.2 rounded">
                            Most watched
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold line-clamp-2 leading-snug mt-0.5">
                        {ch.title}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }
);

VideoPlayer.displayName = "VideoPlayer";

export default VideoPlayer;
