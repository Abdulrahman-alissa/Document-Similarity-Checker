import React, { useEffect, useState } from "react";

interface SimilarityGaugeProps {
  score: number;
}

const SimilarityGauge: React.FC<SimilarityGaugeProps> = ({ score }) => {
  const [animatedScore, setAnimatedScore] = useState(0);
  const circumference = 2 * Math.PI * 44;
  const offset = circumference - (animatedScore / 100) * circumference;

  useEffect(() => {
    const timer = setTimeout(() => setAnimatedScore(score), 100);
    return () => clearTimeout(timer);
  }, [score]);

  const getColor = () => {
    if (score < 30) return "hsl(var(--similarity-low))";
    if (score < 60) return "hsl(var(--similarity-medium))";
    return "hsl(var(--similarity-high))";
  };

  const getLabel = () => {
    if (score < 30) return "Low Similarity";
    if (score < 60) return "Moderate";
    return "High Similarity";
  };

  const getGlowColor = () => {
    if (score < 30) return "var(--similarity-low)";
    if (score < 60) return "var(--similarity-medium)";
    return "var(--similarity-high)";
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative" style={{ filter: `drop-shadow(0 0 20px hsla(${getGlowColor()}, 0.3))` }}>
        <svg width="160" height="160" viewBox="0 0 100 100">
          {/* Background track */}
          <circle
            cx="50" cy="50" r="44"
            fill="none"
            stroke="hsl(var(--secondary))"
            strokeWidth="6"
            opacity="0.5"
          />
          {/* Gradient definition */}
          <defs>
            <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={getColor()} />
              <stop offset="100%" stopColor={getColor()} stopOpacity="0.6" />
            </linearGradient>
          </defs>
          {/* Progress arc */}
          <circle
            cx="50" cy="50" r="44"
            fill="none"
            stroke="url(#gaugeGradient)"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            transform="rotate(-90 50 50)"
            style={{ transition: "stroke-dashoffset 1.5s cubic-bezier(0.4, 0, 0.2, 1)" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-4xl font-extrabold tracking-tight" style={{ color: getColor() }}>
            {Math.round(animatedScore)}%
          </span>
        </div>
      </div>
      <span
        className="text-xs font-bold px-4 py-1.5 rounded-full uppercase tracking-wider"
        style={{ color: getColor(), backgroundColor: `${getColor()}12` }}
      >
        {getLabel()}
      </span>
    </div>
  );
};

export default SimilarityGauge;
