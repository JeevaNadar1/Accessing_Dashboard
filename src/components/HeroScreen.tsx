import { useEffect, useRef, useState } from 'react';

interface HeroScreenProps {
  onEnter: () => void;
}

export function HeroScreen({ onEnter }: HeroScreenProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Ignore autoplay rejection; muted inline loop starts automatically in supported browsers.
      });
    }
  }, []);

  const handleEnter = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => {
      onEnter();
    }, 380);
  };

  return (
    <section
      className={`hero-screen${exiting ? ' is-exiting' : ''}`}
      aria-label="Dashboard intro"
    >
      <figure className="hero-video-layer" aria-hidden="true">
        <div className="hero-video-scrim" />
        <video
          ref={videoRef}
          className="hero-video"
          src="/assets/hero.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
        />
        <div className="hero-video-fade" />
      </figure>

      <div className="hero-content">
        <div className="hero-inner">
          <h1 className="hero-title">Dashboard</h1>

          <div className="hero-row">
            <div className="hero-spacer" aria-hidden="true" />
            <div className="hero-details">
              <p className="hero-subtitle">
                Daily office tasks, routines, notes, and focus—in one calm workspace.
              </p>

              <div className="hero-cta-wrap">
                <button
                  type="button"
                  className="hero-cta"
                  onClick={handleEnter}
                >
                  <span className="hero-cta-label">Open Dashboard</span>
                  <span className="hero-cta-sweep" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
