import { Gift } from 'lucide-react';
import { useGameStore } from '../store/gameStore.ts';
import { CodeTag } from './CodeTag.tsx';

export function OfflineModal() {
  const reward = useGameStore((s) => s.offlineReward);
  const dismiss = useGameStore((s) => s.dismissOfflineReward);

  if (!reward) return null;

  const mins = Math.floor(reward.secondsAway / 60);
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  const timeText = hours > 0 ? `${hours} 小時 ${remMins} 分` : `${Math.max(1, mins)} 分鐘`;

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <CodeTag file="src/ui/OfflineModal.tsx" label="離線收益彈窗" />
        <div className="modal-title">
          <Gift size={20} />
          <span>離線放置收益</span>
        </div>
        <p className="modal-sub">怪寶在你離開的 {timeText} 裡努力打了 {reward.kills} 隻怪！</p>
        <div className="offline-stats">
          <div className="offline-pill">🪙 +{reward.goldEarned} 金幣</div>
          <div className="offline-pill">🧬 +{reward.dnaEarned} DNA</div>
          <div className="offline-pill">🎁 +{reward.itemsFound.length} 件裝備</div>
        </div>
        <button type="button" className="btn-primary" onClick={dismiss}>
          全部收下！
        </button>
      </div>
    </div>
  );
}
