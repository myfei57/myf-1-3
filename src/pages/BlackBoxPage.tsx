import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  Clock,
  Zap,
  Cpu,
  Target,
  CheckCircle,
  XCircle,
  Lightbulb,
  Gift,
  ChevronRight,
  Play,
  Pause,
  FastForward,
  RotateCcw,
  AlertOctagon,
  Info,
  HelpCircle,
  ArrowRight,
  FileText,
} from 'lucide-react';
import { PageContainer } from '../components/PageContainer';
import { Modal } from '../components/Modal';
import { PartCard } from '../components/PartCard';
import { StatBar } from '../components/StatBar';
import { useGameStore } from '../store/useGameStore';
import { formatDate, getRarityColorClass } from '../utils/helpers';
import type {
  AccidentRecord,
  AccidentType,
  TimelineEvent,
  PartType,
} from '../types';

const PART_TYPES: PartType[] = ['head', 'body', 'arm', 'leg', 'core', 'tool'];

const accidentTypeConfig: Record<AccidentType, {
  label: string;
  icon: typeof AlertTriangle;
  color: string;
  bgClass: string;
  textClass: string;
}> = {
  mission_failure: {
    label: '任务失败',
    icon: Target,
    color: 'neon-red',
    bgClass: 'bg-neon-red/20',
    textClass: 'text-neon-red',
  },
  repair_failure: {
    label: '维修失败',
    icon: AlertOctagon,
    color: 'neon-orange',
    bgClass: 'bg-neon-orange/20',
    textClass: 'text-neon-orange',
  },
  severe_overload: {
    label: '严重超载',
    icon: Zap,
    color: 'neon-purple',
    bgClass: 'bg-neon-purple/20',
    textClass: 'text-neon-purple',
  },
  durability_zero: {
    label: '耐久归零',
    icon: Cpu,
    color: 'neon-cyan',
    bgClass: 'bg-neon-cyan/20',
    textClass: 'text-neon-cyan',
  },
};

const timelineEventTypeConfig: Record<TimelineEvent['type'], {
  icon: typeof Info;
  textClass: string;
  borderClass: string;
  bgClass: string;
}> = {
  info: { icon: Info, textClass: 'text-neon-blue', borderClass: 'border-neon-blue bg-neon-blue', bgClass: 'bg-neon-blue/20' },
  warning: { icon: AlertTriangle, textClass: 'text-neon-orange', borderClass: 'border-neon-orange bg-neon-orange', bgClass: 'bg-neon-orange/20' },
  critical: { icon: AlertOctagon, textClass: 'text-neon-red', borderClass: 'border-neon-red bg-neon-red', bgClass: 'bg-neon-red/20' },
  decision: { icon: Target, textClass: 'text-neon-purple', borderClass: 'border-neon-purple bg-neon-purple', bgClass: 'bg-neon-purple/20' },
};

export function BlackBoxPage() {
  const [selectedAccident, setSelectedAccident] = useState<AccidentRecord | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [timelineIndex, setTimelineIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [showAnalysisResult, setShowAnalysisResult] = useState<{
    accuracy: number;
    tipsUnlocked: boolean;
    compensation: { credits: number; materials: number };
  } | null>(null);

  const accidentRecords = useGameStore((s) => s.accidentRecords);
  const analyzeAccident = useGameStore((s) => s.analyzeAccident);
  const claimAccidentCompensation = useGameStore((s) => s.claimAccidentCompensation);
  const config = useGameStore((s) => s.config);

  const sortedRecords = useMemo(() => {
    return [...accidentRecords].sort((a, b) => b.occurredAt - a.occurredAt);
  }, [accidentRecords]);

  const stats = useMemo(() => {
    const total = accidentRecords.length;
    const analyzed = accidentRecords.filter((a) => a.isAnalyzed).length;
    const compensated = accidentRecords.filter((a) => a.compensationGiven).length;
    const byType: Record<AccidentType, number> = {
      mission_failure: 0,
      repair_failure: 0,
      severe_overload: 0,
      durability_zero: 0,
    };
    accidentRecords.forEach((a) => {
      byType[a.type]++;
    });
    return { total, analyzed, compensated, byType };
  }, [accidentRecords]);

  const handleViewDetail = (accident: AccidentRecord) => {
    setSelectedAccident(accident);
    setTimelineIndex(0);
    setIsPlaying(false);
    setShowAnalysisResult(null);
    setShowDetail(true);
  };

  const handlePlayTimeline = () => {
    if (!selectedAccident) return;
    setIsPlaying(true);
  };

  const handlePauseTimeline = () => {
    setIsPlaying(false);
  };

  const handleResetTimeline = () => {
    setTimelineIndex(0);
    setIsPlaying(false);
  };

  const handleNextEvent = () => {
    if (!selectedAccident) return;
    if (timelineIndex < selectedAccident.timeline.length - 1) {
      setTimelineIndex(timelineIndex + 1);
    } else {
      setIsPlaying(false);
    }
  };

  const handleSelectCause = (causeId: string) => {
    if (!selectedAccident || selectedAccident.isAnalyzed) return;
    const result = analyzeAccident(selectedAccident.id, causeId);
    setShowAnalysisResult(result);
    setSelectedAccident((prev) =>
      prev
        ? {
            ...prev,
            selectedCauseId: causeId,
            causeAccuracy: result.accuracy,
            isAnalyzed: true,
            preventionTipsUnlocked: result.tipsUnlocked,
            compensation: result.compensation,
          }
        : null
    );
  };

  const handleClaimCompensation = () => {
    if (!selectedAccident) return;
    claimAccidentCompensation(selectedAccident.id);
    setSelectedAccident((prev) =>
      prev ? { ...prev, compensationGiven: true } : null
    );
  };

  if (isPlaying && selectedAccident) {
    setTimeout(() => {
      handleNextEvent();
    }, 2000 / playbackSpeed);
  }

  return (
    <PageContainer
      title="事故黑匣子"
      subtitle={`总计 ${stats.total} 次事故 | 已分析 ${stats.analyzed} 次 | 已获补偿 ${stats.compensated} 次`}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4">
          <div className="card p-4 mb-4">
            <h3 className="font-display font-bold text-neon-blue mb-4 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              事故统计
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {(Object.entries(accidentTypeConfig) as [AccidentType, typeof accidentTypeConfig[AccidentType]][]).map(
                ([type, cfg]) => (
                  <div
                    key={type}
                    className={`p-3 rounded-lg ${cfg.bgClass}`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <cfg.icon className={`w-4 h-4 ${cfg.textClass}`} />
                      <span className={`text-sm font-bold ${cfg.textClass}`}>
                        {cfg.label}
                      </span>
                    </div>
                    <p className="font-mono text-2xl font-bold text-white">
                      {stats.byType[type]}
                    </p>
                  </div>
                )
              )}
            </div>
          </div>

          <div className="card p-4">
            <h3 className="font-display font-bold text-neon-blue mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5" />
              事故档案
            </h3>
            {sortedRecords.length === 0 ? (
              <div className="text-center py-8 text-white/30">
                <AlertTriangle className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>暂无事故记录</p>
                <p className="text-xs mt-1">当机器人发生故障时会自动记录</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 scrollbar-thin">
                {sortedRecords.map((accident, index) => {
                  const cfg = accidentTypeConfig[accident.type];
                  const Icon = cfg.icon;
                  return (
                    <motion.div
                      key={accident.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      onClick={() => handleViewDetail(accident)}
                      className="card p-4 cursor-pointer hover:ring-2 hover:ring-neon-blue/50 transition-all"
                    >
                      <div className="flex items-start gap-3">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${cfg.bgClass} flex-shrink-0`}>
                          <Icon className={`w-5 h-5 ${cfg.textClass}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <h4 className={`font-display font-bold ${cfg.textClass}`}>
                              {cfg.label}
                            </h4>
                            {accident.isAnalyzed ? (
                              <CheckCircle className="w-4 h-4 text-neon-green flex-shrink-0" />
                            ) : (
                              <HelpCircle className="w-4 h-4 text-neon-orange flex-shrink-0" />
                            )}
                          </div>
                          <p className="text-sm text-white/70 truncate">
                            {accident.robotName}
                            {accident.missionName && ` - ${accident.missionName}`}
                          </p>
                          <div className="flex items-center gap-3 mt-2 text-xs text-white/50">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatDate(accident.occurredAt)}
                            </span>
                            <span className="flex items-center gap-1">
                              <Zap className="w-3 h-3" />
                              {accident.energyPeak}
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-white/30 flex-shrink-0" />
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-8">
          <div className="card p-6">
            <h3 className="font-display font-bold text-neon-blue mb-4 flex items-center gap-2">
              <Lightbulb className="w-5 h-5" />
              系统说明
            </h3>
            <div className="space-y-4 text-white/70">
              <p>
                <strong className="text-neon-blue">事故黑匣子</strong> 会在机器人发生以下情况时自动记录：
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(Object.entries(accidentTypeConfig) as [AccidentType, typeof accidentTypeConfig[AccidentType]][]).map(
                  ([type, cfg]) => (
                    <div key={type} className={`p-4 rounded-lg ${cfg.bgClass} border border-white/10`}>
                      <div className="flex items-center gap-2 mb-2">
                        <cfg.icon className={`w-5 h-5 ${cfg.textClass}`} />
                        <span className={`font-bold ${cfg.textClass}`}>{cfg.label}</span>
                      </div>
                      <p className="text-sm text-white/60">
                        {type === 'mission_failure' && '任务执行失败时自动记录，包含任务难度、适配度等信息'}
                        {type === 'repair_failure' && '维修操作失败时自动记录，包含维修次数、材料消耗等信息'}
                        {type === 'severe_overload' && '能耗严重超过阈值（150%）时自动记录'}
                        {type === 'durability_zero' && '机器人耐久度归零时自动记录'}
                      </p>
                    </div>
                  )
                )}
              </div>
              <div className="p-4 bg-neon-blue/10 rounded-lg border border-neon-blue/30">
                <h4 className="font-bold text-neon-blue mb-2 flex items-center gap-2">
                  <Lightbulb className="w-4 h-4" />
                  如何使用
                </h4>
                <ol className="list-decimal list-inside space-y-2 text-sm">
                  <li>从左侧列表选择一个事故档案</li>
                  <li>查看事故详情，包括零件状态、能耗峰值、兼容冲突</li>
                  <li>使用时间轴功能逐步复盘事故过程</li>
                  <li>选择你认为的事故主要原因</li>
                  <li>如果判断接近真实原因，将解锁防故障建议和少量补偿</li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Modal
        isOpen={showDetail}
        onClose={() => setShowDetail(false)}
        title="事故详情"
        size="xl"
      >
        {selectedAccident && (
          <AccidentDetail
            accident={selectedAccident}
            timelineIndex={timelineIndex}
            isPlaying={isPlaying}
            playbackSpeed={playbackSpeed}
            analysisResult={showAnalysisResult}
            config={config}
            onPlay={handlePlayTimeline}
            onPause={handlePauseTimeline}
            onReset={handleResetTimeline}
            onNext={handleNextEvent}
            onSpeedChange={setPlaybackSpeed}
            onSelectCause={handleSelectCause}
            onClaimCompensation={handleClaimCompensation}
          />
        )}
      </Modal>
    </PageContainer>
  );
}

interface AccidentDetailProps {
  accident: AccidentRecord;
  timelineIndex: number;
  isPlaying: boolean;
  playbackSpeed: number;
  analysisResult: {
    accuracy: number;
    tipsUnlocked: boolean;
    compensation: { credits: number; materials: number };
  } | null;
  config: any;
  onPlay: () => void;
  onPause: () => void;
  onReset: () => void;
  onNext: () => void;
  onSpeedChange: (speed: number) => void;
  onSelectCause: (causeId: string) => void;
  onClaimCompensation: () => void;
}

function AccidentDetail({
  accident,
  timelineIndex,
  isPlaying,
  playbackSpeed,
  analysisResult,
  config,
  onPlay,
  onPause,
  onReset,
  onNext,
  onSpeedChange,
  onSelectCause,
  onClaimCompensation,
}: AccidentDetailProps) {
  const cfg = accidentTypeConfig[accident.type];
  const Icon = cfg.icon;
  const currentEvent = accident.timeline[timelineIndex];
  const totalEvents = accident.timeline.length;
  const progress = ((timelineIndex + 1) / totalEvents) * 100;

  return (
    <div className="space-y-6 max-h-[75vh] overflow-y-auto pr-2 scrollbar-thin">
      <div className={`p-4 rounded-lg ${cfg.bgClass} border border-white/10`}>
        <div className="flex items-center gap-4">
          <div className={`w-14 h-14 rounded-lg flex items-center justify-center ${cfg.bgClass}`}>
            <Icon className={`w-7 h-7 ${cfg.textClass}`} />
          </div>
          <div className="flex-1">
            <h3 className={`font-display text-xl font-bold ${cfg.textClass}`}>
              {cfg.label}
            </h3>
            <p className="text-white/70">
              {accident.robotName}
              {accident.missionName && (
                <span className="text-white/50">
                  {' '}→ {accident.missionName}
                  {accident.missionDifficulty && ` (${accident.missionDifficulty}★)`}
                </span>
              )}
            </p>
            <p className="text-xs text-white/50 mt-1">
              发生时间: {formatDate(accident.occurredAt)}
            </p>
          </div>
          <div className="text-right">
            <div className="flex items-center gap-1 text-neon-orange">
              <Zap className="w-4 h-4" />
              <span className="font-mono font-bold text-lg">{accident.energyPeak}</span>
            </div>
            <p className="text-xs text-white/50">能耗峰值</p>
          </div>
        </div>
      </div>

      <div>
        <h4 className="font-display font-bold text-white mb-3 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-neon-blue" />
          事发前机器人状态
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <div className="card p-3 text-center">
            <p className="text-xs text-white/50 mb-1">总重量</p>
            <p className="font-mono font-bold text-neon-blue">{accident.robotSnapshot.totalWeight}</p>
          </div>
          <div className="card p-3 text-center">
            <p className="text-xs text-white/50 mb-1">总能耗</p>
            <p className="font-mono font-bold text-neon-orange">{accident.robotSnapshot.totalEnergy}</p>
          </div>
          <div className="card p-3 text-center">
            <p className="text-xs text-white/50 mb-1">技能槽</p>
            <p className="font-mono font-bold text-neon-purple">{accident.robotSnapshot.totalSkillSlots}</p>
          </div>
          <div className="card p-3 text-center">
            <p className="text-xs text-white/50 mb-1">耐久度</p>
            <p className={`font-mono font-bold ${
              accident.robotSnapshot.durability / accident.robotSnapshot.maxDurability < 0.3
                ? 'text-neon-red'
                : 'text-neon-green'
            }`}>
              {accident.robotSnapshot.durability}/{accident.robotSnapshot.maxDurability}
            </p>
          </div>
        </div>

        {accident.robotSnapshot.isOverloaded && (
          <div className="flex items-center gap-2 p-3 bg-neon-red/10 rounded-lg border border-neon-red/30 mb-3">
            <AlertTriangle className="w-4 h-4 text-neon-red flex-shrink-0" />
            <span className="text-sm text-neon-red">机器人处于过载状态</span>
          </div>
        )}

        {accident.compatibilityConflicts.length > 0 && (
          <div className="p-3 bg-neon-orange/10 rounded-lg border border-neon-orange/30">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-4 h-4 text-neon-orange flex-shrink-0" />
              <span className="text-sm text-neon-orange font-bold">兼容性冲突 ({accident.compatibilityConflicts.length})</span>
            </div>
            <ul className="text-xs text-white/60 space-y-1">
              {accident.compatibilityConflicts.map((conflict, i) => (
                <li key={i}>• {conflict}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div>
        <h4 className="font-display font-bold text-white mb-3 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-neon-blue" />
          事发前零件状态
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {PART_TYPES.map((type) => {
            const part = accident.robotSnapshot.parts[type];
            if (!part) {
              return (
                <div key={type} className="card p-3 text-center opacity-50">
                  <p className="text-xs text-white/50 capitalize">{type}</p>
                  <p className="text-xs text-white/30 mt-1">未安装</p>
                </div>
              );
            }
            return (
              <div key={type} className="card p-3">
                <p className="text-xs text-white/50 capitalize mb-1">{type}</p>
                <p className={`text-sm font-bold ${getRarityColorClass(part.rarity)} truncate`}>
                  {part.partName}
                </p>
                <div className="mt-2 space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-white/50">耐久</span>
                    <span className={part.durability / part.maxDurability < 0.3 ? 'text-neon-red' : 'text-white/70'}>
                      {part.durability}/{part.maxDurability}
                    </span>
                  </div>
                  <StatBar
                    label=""
                    value={part.durability}
                    max={part.maxDurability}
                    color={part.durability / part.maxDurability < 0.3 ? 'red' : 'green'}
                    showValue={false}
                    height="h-1"
                  />
                  <div className="flex justify-between text-xs mt-1">
                    <span className="text-white/50">能耗</span>
                    <span className="text-neon-orange">{part.energy}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <h4 className="font-display font-bold text-white mb-3 flex items-center gap-2">
          <Clock className="w-4 h-4 text-neon-blue" />
          复盘时间轴
        </h4>

        <div className="card p-4 mb-4">
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-white/50">
                事件 {timelineIndex + 1} / {totalEvents}
              </span>
              <span className="text-sm text-white/50">
                {Math.round(progress)}%
              </span>
            </div>
            <div className="h-1 bg-background-tertiary rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-neon-blue to-neon-purple"
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 mb-4">
            <button
              onClick={onReset}
              className="p-2 rounded-lg bg-background-tertiary hover:bg-white/10 transition-colors"
              title="重置"
            >
              <RotateCcw className="w-4 h-4 text-white/70" />
            </button>
            <button
              onClick={isPlaying ? onPause : onPlay}
              className="p-3 rounded-lg bg-neon-blue hover:bg-neon-blue/80 transition-colors"
              disabled={timelineIndex >= totalEvents - 1}
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 text-white" />
              ) : (
                <Play className="w-5 h-5 text-white" />
              )}
            </button>
            <button
              onClick={onNext}
              className="p-2 rounded-lg bg-background-tertiary hover:bg-white/10 transition-colors"
              disabled={timelineIndex >= totalEvents - 1}
              title="下一个"
            >
              <FastForward className="w-4 h-4 text-white/70" />
            </button>
            <div className="ml-4 flex items-center gap-1">
              <span className="text-xs text-white/50 mr-1">速度:</span>
              {[1, 1.5, 2].map((speed) => (
                <button
                  key={speed}
                  onClick={() => onSpeedChange(speed)}
                  className={`px-2 py-1 text-xs rounded transition-colors ${
                    playbackSpeed === speed
                      ? 'bg-neon-blue text-white'
                      : 'bg-background-tertiary text-white/50 hover:bg-white/10'
                  }`}
                >
                  {speed}x
                </button>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={currentEvent.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
              className={`p-4 rounded-lg border ${
                timelineEventTypeConfig[currentEvent.type].bgClass
              } border-white/10`}
            >
              <div className="flex items-start gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                  timelineEventTypeConfig[currentEvent.type].bgClass
                } flex-shrink-0`}>
                  {(() => {
                    const EvtIcon = timelineEventTypeConfig[currentEvent.type].icon;
                    return (
                      <EvtIcon
                        className={`w-5 h-5 ${timelineEventTypeConfig[currentEvent.type].textClass}`}
                      />
                    );
                  })()}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <h5 className={`font-bold ${timelineEventTypeConfig[currentEvent.type].textClass}`}>
                      {currentEvent.title}
                    </h5>
                    <span className="text-xs text-white/50">
                      {formatDate(currentEvent.timestamp)}
                    </span>
                  </div>
                  <p className="text-white/70 text-sm">{currentEvent.description}</p>
                  {currentEvent.data && Object.keys(currentEvent.data).length > 0 && (
                    <div className="mt-2 p-2 bg-black/30 rounded text-xs">
                      <pre className="text-white/60 font-mono whitespace-pre-wrap">
                        {JSON.stringify(currentEvent.data, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="relative pl-6">
          <div className="absolute left-2 top-0 bottom-0 w-px bg-white/10" />
          {accident.timeline.map((event, index) => {
            const evtCfg = timelineEventTypeConfig[event.type];
            const EvtIcon = evtCfg.icon;
            const isActive = index === timelineIndex;
            const isPast = index < timelineIndex;
            return (
              <div
                key={event.id}
                className={`relative mb-3 ${isActive ? '' : isPast ? 'opacity-50' : 'opacity-30'}`}
              >
                <div
                  className={`absolute -left-6 w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    isActive
                      ? evtCfg.borderClass
                      : isPast
                      ? 'border-neon-green bg-neon-green'
                      : 'border-white/30 bg-background-primary'
                  }`}
                >
                  {isPast && <CheckCircle className="w-2 h-2 text-white" />}
                </div>
                <div className="flex items-center gap-2">
                  <EvtIcon className={`w-3 h-3 ${evtCfg.textClass}`} />
                  <span className={`text-xs ${isActive ? 'text-white font-bold' : 'text-white/50'}`}>
                    {event.title}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <h4 className="font-display font-bold text-white mb-3 flex items-center gap-2">
          <Target className="w-4 h-4 text-neon-blue" />
          事故主因分析
        </h4>

        {analysisResult && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`p-4 rounded-lg mb-4 border ${
              analysisResult.accuracy >= 60
                ? 'bg-neon-green/10 border-neon-green/30'
                : 'bg-neon-red/10 border-neon-red/30'
            }`}
          >
            <div className="flex items-center gap-3 mb-2">
              {analysisResult.accuracy >= 60 ? (
                <CheckCircle className="w-6 h-6 text-neon-green" />
              ) : (
                <XCircle className="w-6 h-6 text-neon-red" />
              )}
              <div>
                <p className={`font-bold ${
                  analysisResult.accuracy >= 60 ? 'text-neon-green' : 'text-neon-red'
                }`}>
                  {analysisResult.accuracy >= 60 ? '分析正确！' : '分析偏差较大'}
                </p>
                <p className="text-sm text-white/60">
                  判断准确度: {analysisResult.accuracy}%
                </p>
              </div>
            </div>
            {analysisResult.tipsUnlocked && (
              <p className="text-sm text-neon-blue mt-2">
                <Lightbulb className="w-4 h-4 inline mr-1" />
                已解锁防故障建议和补偿奖励！
              </p>
            )}
          </motion.div>
        )}

        {!accident.isAnalyzed ? (
          <div className="space-y-3">
            <p className="text-sm text-white/60 mb-4">
              请根据以上信息，选择你认为导致本次事故的主要原因：
            </p>
            {accident.causeOptions.map((cause) => (
              <motion.div
                key={cause.id}
                whileHover={{ scale: 1.01 }}
                onClick={() => onSelectCause(cause.id)}
                className="card p-4 cursor-pointer hover:ring-2 hover:ring-neon-blue/50 transition-all"
              >
                <div className="flex items-start gap-3">
                  <div className="w-5 h-5 rounded-full border-2 border-white/30 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <h5 className="font-bold text-white mb-1">{cause.label}</h5>
                    <p className="text-sm text-white/60">{cause.description}</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-white/30 flex-shrink-0" />
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {accident.causeOptions.map((cause) => {
              const isSelected = cause.id === accident.selectedCauseId;
              const showCorrectness = accident.isAnalyzed;
              return (
                <div
                  key={cause.id}
                  className={`card p-4 ${
                    isSelected
                      ? cause.isCorrect
                        ? 'ring-2 ring-neon-green bg-neon-green/10'
                        : 'ring-2 ring-neon-red bg-neon-red/10'
                      : showCorrectness && cause.isCorrect
                      ? 'ring-2 ring-neon-green/50 bg-neon-green/5'
                      : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex-shrink-0 mt-0.5 flex items-center justify-center ${
                        isSelected
                          ? cause.isCorrect
                            ? 'border-neon-green bg-neon-green'
                            : 'border-neon-red bg-neon-red'
                          : showCorrectness && cause.isCorrect
                          ? 'border-neon-green/50 bg-neon-green/30'
                          : 'border-white/30'
                      }`}
                    >
                      {isSelected && cause.isCorrect && (
                        <CheckCircle className="w-3 h-3 text-white" />
                      )}
                      {isSelected && !cause.isCorrect && (
                        <XCircle className="w-3 h-3 text-white" />
                      )}
                    </div>
                    <div className="flex-1">
                      <h5 className="font-bold text-white mb-1 flex items-center gap-2">
                        {cause.label}
                        {showCorrectness && cause.isCorrect && (
                          <span className="text-xs text-neon-green">(正确答案)</span>
                        )}
                      </h5>
                      <p className="text-sm text-white/60">{cause.description}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {accident.preventionTipsUnlocked && (
        <div>
          <h4 className="font-display font-bold text-white mb-3 flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-neon-orange" />
            防故障建议
          </h4>
          <div className="space-y-3">
            {accident.preventionTips.map((tip) => (
              <motion.div
                key={tip.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="p-4 rounded-lg bg-neon-blue/10 border border-neon-blue/30"
              >
                <h5 className="font-bold text-neon-blue mb-1 flex items-center gap-2">
                  <Lightbulb className="w-4 h-4" />
                  {tip.title}
                </h5>
                <p className="text-sm text-white/70">{tip.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {accident.preventionTipsUnlocked && (
        <div>
          <h4 className="font-display font-bold text-white mb-3 flex items-center gap-2">
            <Gift className="w-4 h-4 text-neon-orange" />
            补偿奖励
          </h4>
          <div className="card p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-6">
                <div className="text-center">
                  <p className="text-xs text-white/50 mb-1">信用点</p>
                  <p className="font-mono font-bold text-xl text-neon-orange">
                    +{accident.compensation.credits}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-white/50 mb-1">材料</p>
                  <p className="font-mono font-bold text-xl text-neon-green">
                    +{accident.compensation.materials}
                  </p>
                </div>
              </div>
              {accident.compensationGiven ? (
                <span className="flex items-center gap-1 text-neon-green">
                  <CheckCircle className="w-4 h-4" />
                  已领取
                </span>
              ) : (
                <button
                  onClick={onClaimCompensation}
                  className="btn btn-primary"
                >
                  <Gift className="w-4 h-4 mr-2" />
                  领取补偿
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
