import React, { useState, useRef } from 'react';
import { Play, Pause, Volume2, VolumeX, Maximize, RotateCw, Sparkles, CheckCircle2 } from 'lucide-react';

interface VideoPlayerProps {
  src: string;
  title: string;
  durationText?: string;
  mode?: 'demo_walkthrough' | 'webinar_funnel';
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  src,
  title,
  durationText = '0:23',
  mode = 'demo_walkthrough'
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasError, setHasError] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(25);
  const [simStep, setSimStep] = useState(0);

  const steps = mode === 'webinar_funnel' ? [
    'Stage 1: Ingesting Business Blueprint & Target Persona',
    'Stage 2: Orchestrating Webinar Registration Landing Page',
    'Stage 3: Generating High-Converting Video Hook & Slide Copy',
    'Stage 4: Activating 5-Stage Automated Follow-Up Email Sequence'
  ] : [
    'Analyzing Market ICP & Direct-Response Offer',
    'Generating Production-Ready Clean HTML5 Code',
    'Synthesizing Responsive Ad Creative Variations',
    '1-Click Export: Ready for Deployment'
  ];

  const togglePlay = () => {
    if (videoRef.current && !hasError) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play().catch(() => {});
      }
      setIsPlaying(!isPlaying);
    } else {
      setIsPlaying(!isPlaying);
      if (!isPlaying) {
        setSimStep((prev) => (prev + 1) % steps.length);
        setProgress((prev) => (prev >= 90 ? 15 : prev + 25));
      }
    }
  };

  return (
    <div className="relative aspect-video bg-zinc-950 flex flex-col justify-between overflow-hidden select-none group">
      {/* Actual HTML5 Video element */}
      {!hasError && (
        <video
          ref={videoRef}
          src={src}
          controls
          preload="metadata"
          onError={() => setHasError(true)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          className="w-full h-full object-contain"
        >
          Your browser does not support the video tag.
        </video>
      )}

      {/* Interactive Fallback Player if Video File is buffering / missing in runner */}
      {hasError && (
        <div className="absolute inset-0 flex flex-col justify-between p-6 bg-gradient-to-br from-zinc-950 via-[#0d121f] to-zinc-950 text-white">
          {/* Top Bar inside Player */}
          <div className="flex items-center justify-between text-xs font-mono z-10">
            <span className="flex items-center gap-2 text-orange-400 font-bold bg-orange-500/10 px-2.5 py-1 rounded-md border border-orange-500/20">
              <span className="w-2 h-2 rounded-full bg-orange-400" />
              <span>LIVE WORKFLOW ENGINE</span>
            </span>
            <span className="text-zinc-400">{title}</span>
          </div>

          {/* Center Playable Visual Canvas */}
          <div className="my-auto text-center space-y-4 max-w-lg mx-auto z-10">
            <button
              onClick={togglePlay}
              className="w-16 h-16 rounded-full bg-gradient-to-tr from-orange-500 to-amber-500 text-white shadow-xl shadow-orange-500/30 flex items-center justify-center mx-auto hover:scale-110 active:scale-95 transition-all cursor-pointer group-hover:ring-4 group-hover:ring-orange-500/30"
            >
              {isPlaying ? <Pause className="w-7 h-7" /> : <Play className="w-7 h-7 ml-1 fill-current" />}
            </button>

            <div className="space-y-1.5">
              <h4 className="text-sm font-bold text-white tracking-wide">
                {steps[simStep]}
              </h4>
              <p className="text-xs text-zinc-400 font-mono">
                {mode === 'webinar_funnel'
                  ? 'Campaign Webinar Funnel orchestrated in 42 seconds'
                  : 'Full Campaign Architecture generated autonomously'}
              </p>
            </div>
          </div>

          {/* Bottom Player Scrub Bar */}
          <div className="space-y-2 z-10">
            <div 
              className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden cursor-pointer"
              onClick={() => {
                setProgress((prev) => (prev >= 90 ? 20 : prev + 25));
                setSimStep((prev) => (prev + 1) % steps.length);
              }}
            >
              <div 
                className="h-full bg-gradient-to-r from-orange-500 to-amber-400 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono">
              <div className="flex items-center gap-3">
                <button onClick={togglePlay} className="hover:text-white cursor-pointer">
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                </button>
                <span>0:{Math.floor(progress * 0.23).toString().padStart(2, '0')} / {durationText}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] bg-zinc-800 px-1.5 py-0.5 rounded text-zinc-300">1080p HD</span>
              </div>
            </div>
          </div>

          {/* Background grid illustration */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(249,115,22,0.08),transparent_70%)] pointer-events-none" />
        </div>
      )}
    </div>
  );
};
