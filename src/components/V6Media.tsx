import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface V6MediaProps {
  src: string;
  poster: string;
  mobileSrc?: string;
  mobilePoster?: string;
  label: string;
  presentation?: boolean;
}

export default function V6Media({ src, poster, mobileSrc, mobilePoster, label, presentation = false }: V6MediaProps) {
  const video = useRef<HTMLVideoElement>(null);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  const [loaded, setLoaded] = useState(false);
  const [paused, setPaused] = useState(true);
  const manualPause = useRef(false);
  const active = useRef(false);
  const source = mobile && mobileSrc ? mobileSrc : src;
  const cover = mobile && mobilePoster ? mobilePoster : poster;

  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)');
    const update = () => setMobile(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setLoaded(true);
        observer.disconnect();
      }
    }, { rootMargin: '200px' });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = video.current;
    if (!element || !loaded) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      if (active.current && !document.hidden && !reduced.matches && !manualPause.current) {
        void element.play().catch(() => setPaused(true));
      } else element.pause();
    };
    const observer = new IntersectionObserver(([entry]) => {
      active.current = entry.isIntersecting;
      update();
    }, { threshold: .35 });
    observer.observe(element);
    document.addEventListener('visibilitychange', update);
    reduced.addEventListener('change', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
      reduced.removeEventListener('change', update);
      element.pause();
    };
  }, [loaded, source]);

  const play = () => {
    const element = video.current;
    if (!element) return;
    manualPause.current = false;
    setLoaded(true);
    void element.play().catch(() => setPaused(true));
  };

  return <div className={`v6-media ${presentation ? 'v6-media-presentation' : 'v6-media-detail'} v6-reveal`}>
    <video ref={video} src={loaded ? source : undefined} poster={cover} muted loop playsInline preload="metadata"
      onPlay={() => setPaused(false)} onPause={() => setPaused(true)} aria-label={label} />
    <div className="v6-media-controls">
      {presentation && <Button variant="secondary" size="icon" aria-label="Ver do início" title="Ver do início" onClick={() => {
        const element = video.current;
        if (!element) return;
        element.currentTime = 0;
        play();
      }}><RotateCcw className="h-4 w-4" /></Button>}
      <Button variant="secondary" size="icon" aria-label={`${paused ? 'Reproduzir' : 'Pausar'} ${label}`} title={paused ? 'Reproduzir' : 'Pausar'} onClick={() => {
        const element = video.current;
        if (!element) return;
        if (element.paused) play();
        else { manualPause.current = true; element.pause(); }
      }}>{paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}</Button>
    </div>
  </div>;
}