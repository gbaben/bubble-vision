/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Hands, Results, HAND_CONNECTIONS } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';
import { Trophy, Play, Pause, RefreshCw, Camera as CameraIcon, Info } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Utility for tailwind class merging
 */
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Bubble {
  id: number;
  x: number;
  y: number;
  radius: number;
  color: string;
  speed: number;
  opacity: number;
}

export default function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const bubblesRef = useRef<Bubble[]>([]);
  const scoreRef = useRef(0);
  const requestRef = useRef<number>(null);
  const lastLandmarksRef = useRef<any>(null);

  /**
   * Initialize bubbles
   */
  const spawnBubble = useCallback(() => {
    const id = Date.now() + Math.random();
    const radius = 20 + Math.random() * 30;
    const x = radius + Math.random() * (640 - radius * 2);
    const y = 480 + radius; // Start below screen
    const speed = 1.5 + Math.random() * 3;
    const colors = ['#00f2ff', '#7000ff', '#ff00c8', '#00ff88'];
    const color = colors[Math.floor(Math.random() * colors.length)];

    return { id, x, y, radius, color, speed, opacity: 0.8 };
  }, []);

  /**
   * Game Loop Logic
   */
  const updateGame = useCallback(() => {
    if (!isPlaying) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Update and draw bubbles
    bubblesRef.current = bubblesRef.current.filter(bubble => {
      bubble.y -= bubble.speed;
      
      // Collision detection with index finger (Landmark 8)
      if (lastLandmarksRef.current) {
        for (const landmarks of lastLandmarksRef.current) {
          const indexFinger = landmarks[8];
          const fx = (1 - indexFinger.x) * canvas.width; // Mirrored
          const fy = indexFinger.y * canvas.height;
          
          const dist = Math.sqrt(Math.pow(fx - bubble.x, 2) + Math.pow(fy - bubble.y, 2));
          if (dist < bubble.radius) {
            scoreRef.current += 10;
            setScore(scoreRef.current);
            return false; // Remove bubble
          }
        }
      }

      // Draw bubble
      ctx.beginPath();
      ctx.arc(bubble.x, bubble.y, bubble.radius, 0, Math.PI * 2);
      ctx.fillStyle = bubble.color;
      ctx.globalAlpha = bubble.opacity;
      ctx.fill();
      
      // Neon glow effect
      ctx.shadowBlur = 15;
      ctx.shadowColor = bubble.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1.0;

      return bubble.y + bubble.radius > 0;
    });

    // Spawn new bubbles
    if (bubblesRef.current.length < 5 && Math.random() < 0.02) {
      bubblesRef.current.push(spawnBubble());
    }

    requestRef.current = requestAnimationFrame(updateGame);
  }, [isPlaying, spawnBubble]);

  /**
   * MediaPipe Setup
   */
  useEffect(() => {
    if (!videoRef.current) return;

    const hands = new Hands({
      locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
      },
    });

    hands.setOptions({
      maxNumHands: 2,
      modelComplexity: 1,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });

    hands.onResults((results: Results) => {
      lastLandmarksRef.current = results.multiHandLandmarks;
      
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;

      // Draw hand landmarks for feedback
      if (results.multiHandLandmarks) {
        for (const landmarks of results.multiHandLandmarks) {
          // Draw index finger tip specifically
          const indexFinger = landmarks[8];
          ctx.beginPath();
          ctx.arc((1 - indexFinger.x) * canvas.width, indexFinger.y * canvas.height, 10, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.shadowBlur = 20;
          ctx.shadowColor = '#00f2ff';
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }
    });

    const camera = new Camera(videoRef.current, {
      onFrame: async () => {
        if (videoRef.current) {
          await hands.send({ image: videoRef.current });
        }
      },
      width: 640,
      height: 480,
    });

    camera.start()
      .then(() => setIsCameraReady(true))
      .catch((err) => {
        console.error('Camera error:', err);
        setError('Accès à la caméra refusé ou non disponible.');
      });

    return () => {
      camera.stop();
      hands.close();
    };
  }, []);

  /**
   * Start/Stop Game
   */
  useEffect(() => {
    if (isPlaying) {
      requestRef.current = requestAnimationFrame(updateGame);
    } else {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isPlaying, updateGame]);

  const toggleGame = () => {
    if (!isPlaying) {
      scoreRef.current = 0;
      setScore(0);
      bubblesRef.current = [];
    }
    setIsPlaying(!isPlaying);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-cyan-100">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 p-6 flex justify-between items-center bg-white/70 backdrop-blur-md border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-600 flex items-center justify-center shadow-lg shadow-cyan-200">
            <RefreshCw className="w-6 h-6 text-white animate-spin-slow" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight uppercase italic text-slate-900">Bubble Vision</h1>
            <p className="text-[10px] text-cyan-600 font-mono uppercase tracking-[0.2em] font-bold">Computer Vision Game Architect</p>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex flex-col items-end">
            <span className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Score Actuel</span>
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              <span className="text-3xl font-mono font-black text-slate-900 tabular-nums">{score}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Game Area */}
      <main className="relative flex flex-col items-center justify-center min-h-screen p-4 pt-28">
        <div className="relative w-full max-w-[840px] aspect-[4/3] rounded-3xl overflow-hidden border-4 border-white bg-slate-200 shadow-[0_32px_64px_-12px_rgba(0,0,0,0.1)] group">
          {/* Webcam Feed (Background) */}
          <video
            ref={videoRef}
            className="absolute inset-0 w-full h-full object-cover scale-x-[-1] opacity-60 contrast-110 brightness-110"
            playsInline
            muted
          />
          
          {/* Game Canvas (Foreground) */}
          <canvas
            ref={canvasRef}
            width={640}
            height={480}
            className="absolute inset-0 w-full h-full z-10 pointer-events-none"
          />

          {/* Overlay Effects */}
          <div className="absolute inset-0 z-20 pointer-events-none bg-gradient-to-t from-white/20 to-transparent" />

          {/* Start Screen Overlay */}
          {!isPlaying && isCameraReady && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-white/80 backdrop-blur-xl transition-all duration-500">
              <div className="text-center space-y-8 max-w-md px-10">
                <div className="space-y-2">
                  <h2 className="text-5xl font-black uppercase italic tracking-tighter leading-none text-slate-900">
                    Bubble <span className="text-cyan-600">Pop</span>
                  </h2>
                  <p className="text-xs font-mono uppercase tracking-[0.4em] text-slate-400">Prêt pour l'action ?</p>
                </div>
                
                <p className="text-sm text-slate-600 font-medium leading-relaxed">
                  Utilisez votre index pour toucher les bulles colorées. 
                  Notre IA détecte vos mouvements en temps réel pour une expérience immersive.
                </p>
                
                <button
                  onClick={toggleGame}
                  className="group relative px-10 py-5 bg-slate-900 text-white font-bold uppercase tracking-widest rounded-2xl overflow-hidden shadow-2xl shadow-slate-200 transition-all hover:scale-105 active:scale-95"
                >
                  <div className="absolute inset-0 bg-cyan-600 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
                  <span className="relative z-10 flex items-center gap-3">
                    <Play className="w-6 h-6 fill-current" />
                    Lancer la Partie
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Loading / Error States */}
          {!isCameraReady && !error && (
            <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-slate-50">
              <div className="relative">
                <RefreshCw className="w-16 h-16 text-cyan-600 animate-spin mb-6" />
                <div className="absolute inset-0 blur-2xl bg-cyan-400/20 animate-pulse" />
              </div>
              <p className="text-xs font-mono uppercase tracking-[0.4em] text-slate-400 font-bold">Calibration Vision...</p>
            </div>
          )}

          {error && (
            <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-white p-10 text-center">
              <div className="w-20 h-20 rounded-full bg-red-50 flex items-center justify-center mb-6">
                <CameraIcon className="w-10 h-10 text-red-500" />
              </div>
              <h3 className="text-2xl font-black uppercase tracking-tight text-slate-900 mb-2">Accès Refusé</h3>
              <p className="text-sm text-slate-500 mb-8 max-w-xs">{error}</p>
              <button 
                onClick={() => window.location.reload()}
                className="px-8 py-3 bg-slate-100 text-slate-900 rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-slate-200 transition-colors"
              >
                Réessayer la Connexion
              </button>
            </div>
          )}
        </div>

        {/* Controls & Instructions */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-8 w-full max-w-[840px]">
          <div className="p-8 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-cyan-50 text-cyan-600">
                <Info className="w-5 h-5" />
              </div>
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-900">Guide Rapide</h3>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed uppercase font-medium">
              Placez-vous à 1 mètre de l'écran. Pointez votre index vers les bulles. 
              Chaque impact génère +10 points.
            </p>
          </div>

          <div className="p-8 rounded-3xl bg-white border border-slate-200 shadow-sm flex flex-col justify-center items-center group">
            <button
              onClick={toggleGame}
              disabled={!isCameraReady}
              className={cn(
                "w-20 h-20 rounded-3xl flex items-center justify-center transition-all shadow-xl",
                isPlaying 
                  ? "bg-red-50 text-red-600 hover:bg-red-600 hover:text-white shadow-red-100" 
                  : "bg-cyan-50 text-cyan-600 hover:bg-cyan-600 hover:text-white shadow-cyan-100"
              )}
            >
              {isPlaying ? <Pause className="w-10 h-10 fill-current" /> : <Play className="w-10 h-10 fill-current ml-1" />}
            </button>
            <span className="mt-4 text-[10px] font-mono uppercase tracking-[0.2em] text-slate-400 font-bold">
              {isPlaying ? "Interrompre" : "Reprendre"}
            </span>
          </div>

          <div className="p-8 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-3 h-3 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-900">Système Actif</h3>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between text-[10px] font-mono uppercase font-bold">
                <span className="text-slate-400">Moteur</span>
                <span className="text-cyan-600">MediaPipe v2</span>
              </div>
              <div className="flex justify-between text-[10px] font-mono uppercase font-bold">
                <span className="text-slate-400">FPS</span>
                <span className="text-cyan-600">60 Stable</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="p-12 text-center border-t border-slate-200 mt-16 bg-white">
        <p className="text-[10px] font-mono uppercase tracking-[0.5em] text-slate-300 font-bold">
          Bubble Vision // Interactive Experience // 2026
        </p>
      </footer>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin-slow {
          animation: spin-slow 12s linear infinite;
        }
      `}} />
    </div>
  );
}
