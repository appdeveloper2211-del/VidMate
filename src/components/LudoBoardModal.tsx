import React from 'react';
import { Crown, Dice5, RotateCcw, Play, X } from 'lucide-react';
import { LudoColor, LudoGameState } from '../types';

interface LudoBoardModalProps {
  game: LudoGameState;
  isHost: boolean;
  canInteract: boolean;
  currentUserName: string;
  onStart: () => void;
  onReset: () => void;
  onRoll: () => void;
  onMoveToken: (tokenId: number) => void;
  onClose: () => void;
}

const COLOR_STYLES: Record<
  LudoColor,
  { label: string; bg: string; border: string; text: string; pill: string }
> = {
  red: {
    label: 'Red',
    bg: 'bg-[#5c0811]',
    border: 'border-[#FF3847]',
    text: 'text-[#FF6B78]',
    pill: 'bg-[#E50914]',
  },
  green: {
    label: 'Green',
    bg: 'bg-[#063d26]',
    border: 'border-emerald-400',
    text: 'text-emerald-300',
    pill: 'bg-emerald-500',
  },
  yellow: {
    label: 'Yellow',
    bg: 'bg-[#4d3504]',
    border: 'border-[#F5B82E]',
    text: 'text-[#FFE07D]',
    pill: 'bg-[#F5B82E]',
  },
  blue: {
    label: 'Blue',
    bg: 'bg-[#0b2354]',
    border: 'border-sky-400',
    text: 'text-sky-300',
    pill: 'bg-sky-500',
  },
};

export const LudoBoardModal: React.FC<LudoBoardModalProps> = ({
  game,
  isHost,
  canInteract,
  currentUserName,
  onStart,
  onReset,
  onRoll,
  onMoveToken,
  onClose,
}) => {
  const activePlayer = game.players[game.currentTurnIndex] || game.players[0];

  return (
    <div className="absolute inset-0 z-50 bg-black/85 backdrop-blur-md flex flex-col justify-end sm:justify-center p-3">
      <div className="w-full max-w-[380px] mx-auto rounded-3xl bg-[#0e0308] border border-[#F5B82E]/60 shadow-[0_0_32px_rgba(229,9,20,0.45)] p-3.5 space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl vm-gloss-gold flex items-center justify-center">
              <Dice5 className="w-4 h-4 text-black" />
            </div>
            <div>
              <h3 className="text-xs font-display font-extrabold text-white">
                Party Room Ludo
              </h3>
              <p className="text-[10px] text-[#FFE07D]">
                {game.lastEvent || 'Ready to play'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Ludo"
            className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4-Corner Ludo Board Visual */}
        <div className="relative rounded-2xl bg-[#060204] border border-white/15 p-2.5">
          <div className="grid grid-cols-2 gap-2">
            {game.players.map((p, idx) => {
              const style = COLOR_STYLES[p.color];
              const isTurn =
                game.status === 'playing' && idx === game.currentTurnIndex;
              const finishedCount = p.tokens.filter((t) => t.progress >= 56).length;

              return (
                <div
                  key={p.color}
                  className={`rounded-2xl p-2.5 border transition-all ${style.bg} ${
                    isTurn
                      ? `${style.border} ring-2 ring-[#FFE07D]/70`
                      : 'border-white/15 opacity-90'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-2">
                    <span className={`text-[10px] font-extrabold truncate ${style.text}`}>
                      {p.name}
                    </span>
                    <span className="text-[9px] font-mono-num text-white/80">
                      {finishedCount}/4 Home
                    </span>
                  </div>

                  {/* 4 Tokens Grid */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {p.tokens.map((token) => {
                      const inYard = token.progress < 0;
                      const finished = token.progress >= 56;
                      const canMoveThis =
                        canInteract &&
                        isTurn &&
                        game.rolledThisTurn &&
                        game.diceValue !== null &&
                        !finished &&
                        (!inYard || game.diceValue === 6);

                      return (
                        <button
                          key={token.id}
                          type="button"
                          disabled={!canMoveThis}
                          onClick={() => onMoveToken(token.id)}
                          title={
                            finished
                              ? 'Home!'
                              : inYard
                              ? 'Roll 6 to exit yard'
                              : `Step ${token.progress}/56`
                          }
                          className={`h-8 rounded-xl border flex flex-col items-center justify-center text-[9px] font-bold transition-transform ${
                            finished
                              ? 'bg-[#F5B82E]/30 border-[#FFE07D] text-[#FFE07D]'
                              : inYard
                              ? 'bg-black/40 border-white/20 text-zinc-300'
                              : `${style.pill} border-white text-white shadow`
                          } ${canMoveThis ? 'animate-pulse ring-2 ring-white hover:scale-105' : ''}`}
                        >
                          <span>{finished ? '★' : inYard ? 'Y' : token.progress}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Center Track Progress & Dice */}
          <div className="mt-2.5 rounded-xl bg-black/75 border border-[#F5B82E]/40 px-3 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              {game.status === 'finished' && game.winner ? (
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#FFE07D]">
                  <Crown className="w-4 h-4" />
                  <span>Winner: {game.winner}</span>
                </div>
              ) : game.status === 'playing' ? (
                <div className="text-[11px] text-white">
                  Turn:{' '}
                  <strong className={COLOR_STYLES[activePlayer.color].text}>
                    {activePlayer.name}
                  </strong>
                  {game.rolledThisTurn && game.diceValue && (
                    <span className="ml-1.5 text-[10px] text-zinc-300">
                      (Tap a highlighted token)
                    </span>
                  )}
                </div>
              ) : (
                <div className="text-[11px] text-zinc-300">
                  {isHost
                    ? 'Start Ludo match for seated players'
                    : 'Waiting for Host to start Ludo'}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {game.diceValue && (
                <div className="w-8 h-8 rounded-xl bg-white text-black font-black text-sm flex items-center justify-center shadow">
                  {game.diceValue}
                </div>
              )}

              {game.status === 'playing' && canInteract && !game.rolledThisTurn && (
                <button
                  type="button"
                  onClick={onRoll}
                  className="px-3 py-1.5 rounded-full vm-gloss-red text-[11px] font-bold text-white inline-flex items-center gap-1"
                >
                  <Dice5 className="w-3.5 h-3.5" />
                  <span>Roll</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Host Match Controls */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] text-zinc-400">
            Playing as <strong className="text-white">{currentUserName}</strong> ·{' '}
            {canInteract ? 'Active' : 'Spectating'}
          </span>
          {isHost && (
            <div className="flex items-center gap-1.5">
              {game.status !== 'playing' && (
                <button
                  type="button"
                  onClick={onStart}
                  className="px-3 py-1.5 rounded-full vm-gloss-gold text-[10px] font-extrabold inline-flex items-center gap-1"
                >
                  <Play className="w-3 h-3" />
                  <span>Start Match</span>
                </button>
              )}
              <button
                type="button"
                onClick={onReset}
                className="px-2.5 py-1.5 rounded-full vm-gloss-dark-btn text-[10px] font-bold text-zinc-200 inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
