import React, { useEffect, useRef, useState } from 'react';
import {
  Disc3,
  Globe,
  Link2,
  Loader2,
  Music,
  Pause,
  Play,
  Plus,
  Search,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { PlaylistTrack } from '../types';
import { INITIAL_PLAYLIST_TRACKS } from '../data/catalog';
import { LiveApi } from '../lib/realtimeClient';
import { soundEngine } from '../utils/sound';

export { INITIAL_PLAYLIST_TRACKS };

interface MusicPlaylistPlayerProps {
  tracks: PlaylistTrack[];
  setTracks: React.Dispatch<React.SetStateAction<PlaylistTrack[]>>;
  onPlaybackSync: (isPlaying: boolean, bpm: number) => void;
}

export const MusicPlaylistPlayer: React.FC<MusicPlaylistPlayerProps> = ({
  tracks,
  setTracks,
  onPlaybackSync,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.55);
  const [onlineTitle, setOnlineTitle] = useState('');
  const [onlineArtist, setOnlineArtist] = useState('');
  const [onlineUrl, setOnlineUrl] = useState('');
  const [searchQuery, setSearchQuery] = useState('Arijit Singh');
  const [searchResults, setSearchResults] = useState<PlaylistTrack[]>([]);
  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const synthTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeTrack = tracks[activeIndex] || tracks[0];

  const stopSynth = () => {
    if (synthTimerRef.current !== null) {
      window.clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }
  };

  const stopAudioElement = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  const startSynthLoop = (track: PlaylistTrack) => {
    stopSynth();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const scaleByPreset: Record<string, number[]> = {
      lofi: [261.63, 311.13, 349.23, 392.0, 466.16],
      party: [293.66, 369.99, 440.0, 523.25, 587.33],
      bhangra: [246.94, 277.18, 329.63, 369.99, 493.88],
      chill: [220.0, 261.63, 329.63, 392.0, 440.0],
    };

    const notes = scaleByPreset[track.synthPreset || 'party'] || scaleByPreset.party;
    let step = 0;
    const stepMs = Math.max(180, Math.round((60 / track.bpm / 2) * 1000));

    const playStep = () => {
      if (!audioCtxRef.current) return;
      const now = audioCtxRef.current.currentTime;
      const osc = audioCtxRef.current.createOscillator();
      const gain = audioCtxRef.current.createGain();
      osc.type = track.synthPreset === 'party' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(notes[step % notes.length], now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.02, volume * 0.14), now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(audioCtxRef.current.destination);
      osc.start(now);
      osc.stop(now + 0.26);
      step += 1;
    };

    playStep();
    synthTimerRef.current = window.setInterval(playStep, stepMs);
  };

  useEffect(() => {
    onPlaybackSync(isPlaying, activeTrack?.bpm || 115);
  }, [isPlaying, activeTrack?.bpm, onPlaybackSync]);

  useEffect(() => {
    if (!isPlaying || !activeTrack) {
      stopSynth();
      stopAudioElement();
      return;
    }

    if (activeTrack.sourceType === 'synth') {
      stopAudioElement();
      startSynthLoop(activeTrack);
    } else if (activeTrack.url) {
      stopSynth();
      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      audioRef.current.src = activeTrack.url;
      audioRef.current.volume = volume;
      audioRef.current.loop = true;
      void audioRef.current.play().catch(() => {
        setErrorMsg('Browser could not stream this external URL; try a direct MP3/OGG stream or upload a local file.');
        setIsPlaying(false);
      });
    }

    return () => {
      stopSynth();
    };
  }, [isPlaying, activeTrack?.id, volume]);

  useEffect(() => {
    return () => {
      stopSynth();
      stopAudioElement();
    };
  }, []);

  const handleUploadTrack = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);

    const finishAdd = (trackUrl: string, notice?: string) => {
      const newTrack: PlaylistTrack = {
        id: `trk_up_${Date.now()}`,
        title: file.name.replace(/\.[^.]+$/, ''),
        artist: 'Uploaded Audio',
        sourceType: 'uploaded',
        url: trackUrl,
        bpm: 118,
        durationLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
      };
      setTracks((prev) => [newTrack, ...prev]);
      setActiveIndex(0);
      setIsPlaying(true);
      if (notice) setErrorMsg(notice);
    };

    if (file.size <= 1.8 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
          finishAdd(reader.result);
        } else {
          finishAdd(URL.createObjectURL(file));
        }
      };
      reader.onerror = () => {
        finishAdd(URL.createObjectURL(file));
      };
      reader.readAsDataURL(file);
    } else {
      finishAdd(
        URL.createObjectURL(file),
        'Track exceeds 1.8 MB cloud upload limit — playing locally for this session. For permanent cross-device sync, upload a file under 1.8 MB or paste an HTTPS stream URL.'
      );
    }
  };

  const handleAddOnlineTrack = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanedUrl = onlineUrl.trim();
    if (!cleanedUrl.startsWith('https://')) {
      setErrorMsg('Please enter a valid HTTPS direct audio URL.');
      return;
    }
    const newTrack: PlaylistTrack = {
      id: `trk_web_${Date.now()}`,
      title: onlineTitle.trim() || 'Online Audio Stream',
      artist: onlineArtist.trim() || 'Web Radio / Listing',
      sourceType: 'online',
      url: cleanedUrl,
      bpm: 120,
      durationLabel: 'Online Stream',
    };
    setTracks((prev) => [newTrack, ...prev]);
    setOnlineTitle('');
    setOnlineArtist('');
    setOnlineUrl('');
    setActiveIndex(0);
  };

  const handleRemoveTrack = (id: string) => {
    if (tracks.length <= 1) return;
    setIsPlaying(false);
    setTracks((prev) => prev.filter((t) => t.id !== id));
    setActiveIndex(0);
  };

  const handleSearchLiveMusic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setErrorMsg(null);
    try {
      const data = await LiveApi.searchMusicOnline(searchQuery.trim());
      setSearchResults(data.tracks || []);
      if (!data.tracks || data.tracks.length === 0) {
        setErrorMsg('No streamable previews found for that query. Try another artist or song name.');
      }
    } catch {
      setErrorMsg('Live music search temporarily unreachable. You can upload audio or add a direct URL.');
    } finally {
      setSearching(false);
    }
  };

  const handleAddAndPlaySearchTrack = (trk: PlaylistTrack) => {
    soundEngine.playClick();
    const existingIdx = tracks.findIndex((t) => t.id === trk.id);
    if (existingIdx >= 0) {
      setActiveIndex(existingIdx);
      setIsPlaying(true);
      return;
    }
    setTracks((prev) => [trk, ...prev]);
    setActiveIndex(0);
    setIsPlaying(true);
  };

  return (
    <div className="space-y-5 overflow-x-hidden">
      <div className="iois-hero-bar">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 shrink-0">
              <Music className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-white truncate">
                Room Song Playlist, Upload &amp; Online Listing
              </h2>
              <p className="text-xs text-slate-300 mt-0.5 break-words">
                Play built-in studio grooves, upload MP3/WAV tracks, or list online audio URLs. Playing music syncs 3D Voice Room dancing.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleUploadTrack}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Song File</span>
            </button>
          </div>
        </div>
      </div>

      <div className="iois-card p-4 sm:p-6 space-y-5">
        {/* Active Deck */}
        {activeTrack && (
          <div className="bg-slate-900 dark:bg-slate-950/90 text-white rounded-2xl border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {activeTrack.artworkUrl ? (
                <img
                  src={activeTrack.artworkUrl}
                  alt={activeTrack.title}
                  className="w-12 h-12 rounded-xl object-cover border border-emerald-500/40 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-emerald-600/30 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                  <Disc3 className={`w-6 h-6 ${isPlaying ? 'animate-spin' : ''}`} />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">{activeTrack.title}</div>
                <div className="text-xs text-slate-400 truncate">
                  {activeTrack.artist} · {activeTrack.durationLabel}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setActiveIndex((i) => (i - 1 + tracks.length) % tracks.length)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 transition-colors"
                aria-label="Previous track"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsPlaying((p) => !p);
                }}
                className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white px-4"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((i) => (i + 1) % tracks.length)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 transition-colors"
                aria-label="Next track"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <div className="hidden md:flex items-center gap-2 ml-2">
                <Volume2 className="w-4 h-4 text-slate-400" />
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-20 accent-emerald-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* Live Online Music Search (iTunes Search API) */}
        <div className="bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/70 rounded-2xl p-4 space-y-3">
          <form onSubmit={handleSearchLiveMusic} className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-emerald-700 dark:text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search live songs & artists worldwide (e.g. Arijit Singh, Dua Lipa, Lo-Fi)..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-900 border border-emerald-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
              <span>{searching ? 'Searching...' : 'Search Live Songs'}</span>
            </button>
          </form>

          {searchResults.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pt-1">
              {searchResults.map((resTrack) => (
                <button
                  key={resTrack.id}
                  type="button"
                  onClick={() => handleAddAndPlaySearchTrack(resTrack)}
                  className="flex items-center gap-2.5 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-left transition-all min-w-0"
                >
                  {resTrack.artworkUrl ? (
                    <img
                      src={resTrack.artworkUrl}
                      alt={resTrack.title}
                      className="w-10 h-10 rounded-lg object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                      <Music className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{resTrack.title}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {resTrack.artist} · {resTrack.durationLabel}
                    </div>
                  </div>
                  <Play className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
            {errorMsg}
          </div>
        )}

        {/* Add Online Track Form + Playlist Listing */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleAddOnlineTrack}
            className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3 text-xs"
          >
            <div className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Add Online Track Listing</span>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Song Title:</label>
              <input
                type="text"
                required
                value={onlineTitle}
                onChange={(e) => setOnlineTitle(e.target.value)}
                placeholder="e.g. Evening Chill Mix"
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Artist Name:</label>
              <input
                type="text"
                value={onlineArtist}
                onChange={(e) => setOnlineArtist(e.target.value)}
                placeholder="e.g. DJ Aarav"
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Direct HTTPS Audio URL:</label>
              <div className="relative">
                <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  required
                  value={onlineUrl}
                  onChange={(e) => setOnlineUrl(e.target.value)}
                  placeholder="https://example.com/track.mp3"
                  className="w-full pl-8 pr-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-mono"
                />
              </div>
            </div>
            <button
              type="submit"
              className="iois-btn w-full bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 text-white"
            >
              <Plus className="w-4 h-4" />
              <span>Add to Online Playlist</span>
            </button>
          </form>

          <div className="lg:col-span-2 divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden bg-white dark:bg-slate-900/70">
            {tracks.map((trk, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <div
                  key={trk.id}
                  className={`p-3.5 flex items-center justify-between gap-3 text-xs transition-colors ${
                    isCurrent
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/40'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveIndex(idx);
                      setIsPlaying(true);
                    }}
                    className="flex items-center gap-3 text-left min-w-0 flex-1"
                  >
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isCurrent && isPlaying
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {isCurrent && isPlaying ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">{trk.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {trk.artist} · {trk.sourceType.toUpperCase()} · {trk.durationLabel}
                      </div>
                    </div>
                  </button>

                  {tracks.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveTrack(trk.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg shrink-0"
                      title="Remove from playlist"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
