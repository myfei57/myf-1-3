import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  Store,
  Part,
  PartType,
  Rarity,
  Robot,
  MissionRecord,
  RepairRecord,
  AssemblyPlan,
  GameConfig,
  AccidentRecord,
  AccidentType,
  AccidentCauseOption,
  PreventionTip,
  TimelineEvent,
  PartStateSnapshot,
} from '../types';
import {
  DEFAULT_CONFIG,
  MISSIONS,
  INITIAL_CREDITS,
  INITIAL_MATERIALS,
  BLIND_BOX_PRICES,
} from '../data/defaultConfig';
import {
  generateId,
  generateRandomPart,
  calculateRobotStats as calcStats,
  calculateAdaptability as calcAdapt,
  clamp,
} from '../utils/helpers';

const EMPTY_SELECTED_PARTS: Record<PartType, Part | null> = {
  head: null,
  body: null,
  arm: null,
  leg: null,
  core: null,
  tool: null,
};

const PART_TYPES: PartType[] = ['head', 'body', 'arm', 'leg', 'core', 'tool'];

function createPartSnapshot(part: Part | null): PartStateSnapshot | null {
  if (!part) return null;
  return {
    partId: part.id,
    partName: part.name,
    partType: part.type,
    rarity: part.rarity,
    durability: part.durability,
    maxDurability: part.maxDurability,
    weight: part.weight,
    energy: part.energy,
  };
}

function createRobotSnapshot(robot: Robot): AccidentRecord['robotSnapshot'] {
  const partsSnapshot: Record<PartType, PartStateSnapshot | null> = {
    head: null,
    body: null,
    arm: null,
    leg: null,
    core: null,
    tool: null,
  };
  for (const type of PART_TYPES) {
    partsSnapshot[type] = createPartSnapshot(robot.parts[type]);
  }
  return {
    totalWeight: robot.totalWeight,
    totalEnergy: robot.totalEnergy,
    totalSkillSlots: robot.totalSkillSlots,
    durability: robot.durability,
    maxDurability: robot.maxDurability,
    isOverloaded: robot.isOverloaded,
    compatibilityIssues: [...robot.compatibilityIssues],
    parts: partsSnapshot,
  };
}

function getAccidentTypeLabel(type: AccidentType): string {
  const labels: Record<AccidentType, string> = {
    mission_failure: '任务失败',
    repair_failure: '维修失败',
    severe_overload: '严重超载',
    durability_zero: '耐久归零',
  };
  return labels[type];
}

function generateCauseOptionsForMissionFailure(
  adaptability: number,
  isOverloaded: boolean,
  hasCompatibilityIssues: boolean,
  robotDurability: number,
  maxDurability: number
): AccidentCauseOption[] {
  const options: AccidentCauseOption[] = [];

  if (adaptability < 40) {
    options.push({
      id: 'cause_low_adapt',
      label: '机器人与任务适配度过低',
      description: '机器人的属性无法满足任务的基础要求，导致任务失败。',
      isCorrect: true,
      accuracy: 90,
    });
  }

  if (isOverloaded) {
    options.push({
      id: 'cause_overload',
      label: '机器人处于过载状态',
      description: '能耗超出阈值导致系统不稳定，性能大幅下降。',
      isCorrect: true,
      accuracy: 85,
    });
  }

  if (hasCompatibilityIssues) {
    options.push({
      id: 'cause_compatibility',
      label: '零件兼容性问题',
      description: '部分零件之间存在兼容性冲突，导致协同效率低下。',
      isCorrect: true,
      accuracy: 80,
    });
  }

  if (robotDurability / maxDurability < 0.3) {
    options.push({
      id: 'cause_durability',
      label: '机器人耐久度过低',
      description: '耐久度不足导致在任务执行过程中出现故障。',
      isCorrect: true,
      accuracy: 85,
    });
  }

  options.push(
    {
      id: 'cause_bad_luck',
      label: '运气不佳，随机事件',
      description: '任务执行过程中遇到了不可预见的意外情况。',
      isCorrect: false,
      accuracy: 30,
    },
    {
      id: 'cause_mission_too_hard',
      label: '任务难度过高',
      description: '任务本身难度超出了当前机器人的能力范围。',
      isCorrect: adaptability < 50,
      accuracy: adaptability < 50 ? 70 : 20,
    },
    {
      id: 'cause_operator_error',
      label: '操作失误',
      description: '任务指挥过程中出现了人为判断错误。',
      isCorrect: false,
      accuracy: 40,
    },
    {
      id: 'cause_equipment_ageing',
      label: '设备老化',
      description: '零件老化导致性能下降。',
      isCorrect: false,
      accuracy: 50,
    }
  );

  return options.sort(() => Math.random() - 0.5);
}

function generateCauseOptionsForRepairFailure(
  repairAttempts: number,
  maxRepairs: number
): AccidentCauseOption[] {
  const options: AccidentCauseOption[] = [];

  if (repairAttempts >= maxRepairs - 1) {
    options.push({
      id: 'cause_too_many_repairs',
      label: '维修次数过多',
      description: '机器人已经经过多次维修，成功率大幅下降。',
      isCorrect: true,
      accuracy: 90,
    });
  }

  options.push(
    {
      id: 'cause_material_quality',
      label: '维修材料质量问题',
      description: '使用的维修材料质量不佳，影响维修效果。',
      isCorrect: false,
      accuracy: 45,
    },
    {
      id: 'cause_damage_too_severe',
      label: '损坏过于严重',
      description: '机器人损坏程度超出了常规维修的能力范围。',
      isCorrect: true,
      accuracy: 75,
    },
    {
      id: 'cause_technician_error',
      label: '维修技师操作失误',
      description: '维修过程中出现了技术失误。',
      isCorrect: false,
      accuracy: 35,
    },
    {
      id: 'cause_part_incompatibility',
      label: '零件不兼容',
      description: '内部零件之间存在兼容性冲突，影响维修效果。',
      isCorrect: false,
      accuracy: 55,
    },
    {
      id: 'cause_system_fatigue',
      label: '系统疲劳积累',
      description: '长期使用导致系统疲劳，难以修复。',
      isCorrect: true,
      accuracy: 70,
    }
  );

  return options.sort(() => Math.random() - 0.5);
}

function generateCauseOptionsForDurabilityZero(
  isOverloaded: boolean,
  hasCompatibilityIssues: boolean
): AccidentCauseOption[] {
  const options: AccidentCauseOption[] = [];

  if (isOverloaded) {
    options.push({
      id: 'cause_overload_durability',
      label: '长期过载运行',
      description: '机器人长期处于过载状态，加速了耐久损耗。',
      isCorrect: true,
      accuracy: 95,
    });
  }

  if (hasCompatibilityIssues) {
    options.push({
      id: 'cause_compatibility_durability',
      label: '兼容性冲突加剧损耗',
      description: '零件不兼容导致额外的磨损和能耗。',
      isCorrect: true,
      accuracy: 80,
    });
  }

  options.push(
    {
      id: 'cause_lack_of_maintenance',
      label: '缺乏定期维护',
      description: '没有及时进行维修和保养，导致耐久持续下降。',
      isCorrect: true,
      accuracy: 85,
    },
    {
      id: 'cause_overuse',
      label: '过度使用',
      description: '频繁执行高难度任务，没有给机器人足够的休息时间。',
      isCorrect: true,
      accuracy: 75,
    },
    {
      id: 'cause_part_quality',
      label: '零件质量问题',
      description: '使用的零件本身质量不佳，耐久消耗过快。',
      isCorrect: false,
      accuracy: 40,
    },
    {
      id: 'cause_environmental',
      label: '环境因素',
      description: '恶劣的工作环境加速了零件损耗。',
      isCorrect: false,
      accuracy: 30,
    }
  );

  return options.sort(() => Math.random() - 0.5);
}

function generateCauseOptionsForSevereOverload(): AccidentCauseOption[] {
  return [
    {
      id: 'cause_energy_overload',
      label: '能耗配置过高',
      description: '选择的零件总能耗严重超过了安全阈值。',
      isCorrect: true,
      accuracy: 95,
    },
    {
      id: 'cause_too_many_high_energy_parts',
      label: '高能耗零件过多',
      description: '组装了过多高能耗零件，导致系统不堪重负。',
      isCorrect: true,
      accuracy: 85,
    },
    {
      id: 'cause_ignored_warnings',
      label: '忽视过载警告',
      description: '在组装时没有注意到能耗警告，继续使用过载配置。',
      isCorrect: true,
      accuracy: 80,
    },
    {
      id: 'cause_missing_core',
      label: '核心部件不足',
      description: '核心部件能耗处理能力不足。',
      isCorrect: false,
      accuracy: 50,
    },
    {
      id: 'cause_software_issue',
      label: '系统软件问题',
      description: '能源管理软件出现故障。',
      isCorrect: false,
      accuracy: 25,
    },
  ].sort(() => Math.random() - 0.5);
}

function generatePreventionTips(
  type: AccidentType,
  causeOptions: AccidentCauseOption[]
): PreventionTip[] {
  const correctCauses = causeOptions.filter((c) => c.isCorrect);
  const tips: PreventionTip[] = [];

  if (type === 'mission_failure') {
    if (correctCauses.some((c) => c.id === 'cause_low_adapt')) {
      tips.push({
        id: 'tip_check_adapt',
        title: '仔细检查任务适配度',
        description: '在派遣任务前，仔细查看机器人与任务的适配度评分，优先选择适配度70%以上的任务。',
      });
    }
    if (correctCauses.some((c) => c.id === 'cause_overload')) {
      tips.push({
        id: 'tip_avoid_overload',
        title: '避免过载运行',
        description: '确保机器人的总能耗不超过阈值，过载会显著降低任务成功率。',
      });
    }
    if (correctCauses.some((c) => c.id === 'cause_compatibility')) {
      tips.push({
        id: 'tip_check_compatibility',
        title: '检查零件兼容性',
        description: '组装时注意零件之间的兼容性，避免不兼容的零件会降低整体性能。',
      });
    }
    if (correctCauses.some((c) => c.id === 'cause_durability')) {
      tips.push({
        id: 'tip_maintain_durability',
        title: '保持充足耐久',
        description: '在执行任务前确保机器人耐久度在50%以上，低耐久会增加失败风险。',
      });
    }
  }

  if (type === 'repair_failure') {
    tips.push({
      id: 'tip_repair_limit',
      title: '关注维修次数',
      description: '注意机器人维修次数越多，成功率越低。当维修次数接近上限时，考虑拆解回收零件重新组装。',
    });
    tips.push({
      id: 'tip_timely_repair',
      title: '及时维修',
      description: '不要等到耐久度归零后再维修，尽早维修可以提高成功率并降低成本。',
    });
  }

  if (type === 'durability_zero') {
    tips.push({
      id: 'tip_regular_check',
      title: '定期检查耐久',
      description: '定期检查机器人的耐久度，在耐久度低于30%时及时进行维修。',
    });
    tips.push({
      id: 'tip_avoid_high_difficulty',
      title: '避免高难度任务',
      description: '耐久度低的机器人避免执行高难度任务，高难度任务会造成更大的耐久损耗。',
    });
  }

  if (type === 'severe_overload') {
    tips.push({
      id: 'tip_balance_energy',
      title: '平衡能耗配置',
      description: '在组装时注意平衡各零件的能耗，避免总能耗超过阈值。',
    });
    tips.push({
      id: 'tip_monitor_energy',
      title: '使用低能耗零件',
      description: '优先选择能耗较低的零件，或者升级核心部件以提高能耗处理能力。',
    });
  }

  tips.push({
    id: 'tip_general_maintenance',
    title: '定期维护',
    description: '建立定期维护机制，及时发现并解决潜在问题。',
  });

  return tips;
}

function generateTimeline(
  type: AccidentType,
  robot: Robot,
  missionName?: string,
  missionDifficulty?: number,
  adaptability?: number,
  repairAttempts?: number
): TimelineEvent[] {
  const baseTime = Date.now();
  const events: TimelineEvent[] = [];

  events.push({
    id: generateId(),
    timestamp: baseTime - 300000,
    type: 'info',
    title: '系统启动',
    description: `${robot.name} 启动完成，各系统自检正常。`,
    data: {
      durability: robot.durability,
      energy: robot.totalEnergy,
    },
  });

  if (type === 'mission_failure' && missionName) {
    events.push({
      id: generateId(),
      timestamp: baseTime - 240000,
      type: 'info',
      title: '任务接受',
      description: `接受任务: ${missionName}，难度: ${missionDifficulty}星。`,
      data: {
        missionName,
        missionDifficulty,
      },
    });

    if (adaptability !== undefined) {
      events.push({
        id: generateId(),
        timestamp: baseTime - 180000,
        type: adaptability >= 70 ? 'info' : adaptability >= 40 ? 'warning' : 'critical',
        title: '适配度评估',
        description: `任务适配度评估结果: ${adaptability}%。`,
        data: { adaptability },
      });
    }

    if (robot.isOverloaded) {
      events.push({
        id: generateId(),
        timestamp: baseTime - 120000,
        type: 'warning',
        title: '过载警告',
        description: '检测到机器人处于过载状态，性能将受到影响。',
        data: { energy: robot.totalEnergy },
      });
    }

    if (robot.compatibilityIssues.length > 0) {
      events.push({
        id: generateId(),
        timestamp: baseTime - 60000,
        type: 'warning',
        title: '兼容性警告',
        description: `检测到 ${robot.compatibilityIssues.length} 个兼容性问题: ${robot.compatibilityIssues.join('; ')}`,
        data: { issues: robot.compatibilityIssues },
      });
    }

    events.push({
      id: generateId(),
      timestamp: baseTime - 30000,
      type: 'decision',
      title: '任务执行决策',
      description: '确认执行任务，系统开始运行。',
    });

    events.push({
      id: generateId(),
      timestamp: baseTime,
      type: 'critical',
      title: '任务失败',
      description: '任务执行过程中发生故障，任务失败。',
      data: { result: 'failure' },
    });
  }

  if (type === 'repair_failure') {
    events.push({
      id: generateId(),
      timestamp: baseTime - 180000,
      type: 'info',
      title: '维修开始',
      description: `开始第 ${repairAttempts} 次维修尝试。`,
      data: { repairAttempts },
    });

    events.push({
      id: generateId(),
      timestamp: baseTime - 120000,
      type: 'info',
      title: '材料消耗',
      description: '维修材料已投入使用。',
    });

    if (repairAttempts && repairAttempts > 2) {
      events.push({
        id: generateId(),
        timestamp: baseTime - 60000,
        type: 'warning',
        title: '维修风险警告',
        description: `已进行 ${repairAttempts - 1} 次维修，成功率降低。`,
      });
    }

    events.push({
      id: generateId(),
      timestamp: baseTime - 30000,
      type: 'decision',
      title: '维修执行',
      description: '开始执行维修操作。',
    });

    events.push({
      id: generateId(),
      timestamp: baseTime,
      type: 'critical',
      title: '维修失败',
      description: '维修过程中出现意外，维修失败。',
    });
  }

  if (type === 'durability_zero') {
    events.push({
      id: generateId(),
      timestamp: baseTime - 300000,
      type: 'warning',
      title: '耐久警告',
      description: '耐久度已低于安全阈值。',
      data: { durability: robot.durability },
    });

    if (robot.isOverloaded) {
      events.push({
        id: generateId(),
        timestamp: baseTime - 240000,
        type: 'warning',
        title: '过载警告',
        description: '过载状态加速耐久消耗。',
      });
    }

    events.push({
      id: generateId(),
      timestamp: baseTime - 180000,
      type: 'critical',
      title: '耐久严重不足',
      description: '耐久度严重不足，建议立即维修。',
    });

    events.push({
      id: generateId(),
      timestamp: baseTime - 60000,
      type: 'decision',
      title: '继续运行决策',
      description: '系统在低耐久状态下继续运行。',
    });

    events.push({
      id: generateId(),
      timestamp: baseTime,
      type: 'critical',
      title: '耐久归零',
      description: '机器人耐久度归零，系统强制停机。',
    });
  }

  if (type === 'severe_overload') {
    const threshold = 100;

    events.push({
      id: generateId(),
      timestamp: baseTime - 300000,
      type: 'info',
      title: '组装完成',
      description: '新零件组装完成。',
    });

    events.push({
      id: generateId(),
      timestamp: baseTime - 240000,
      type: 'warning',
      title: '能耗警告',
      description: `总能耗 ${robot.totalEnergy} 超过阈值 ${threshold}。`,
      data: { energy: robot.totalEnergy },
    });

    events.push({
      id: generateId(),
      timestamp: baseTime - 180000,
      type: 'critical',
      title: '严重超载警告',
      description: '系统处于严重超载状态，可能导致系统崩溃。',
    });

    events.push({
      id: generateId(),
      timestamp: baseTime - 60000,
      type: 'decision',
      title: '继续运行决策',
      description: '系统在超载状态下继续运行。',
    });

    events.push({
      id: generateId(),
      timestamp: baseTime,
      type: 'critical',
      title: '系统过载保护触发',
      description: '严重超载导致系统保护性停机。',
    });
  }

  return events;
}

export const useGameStore = create<Store>()(
  persist(
    (set, get) => ({
      parts: [],
      robots: [],
      credits: INITIAL_CREDITS,
      materials: INITIAL_MATERIALS,
      missionRecords: [],
      repairRecords: [],
      assemblyPlans: [],
      accidentRecords: [],
      config: DEFAULT_CONFIG,
      selectedParts: { ...EMPTY_SELECTED_PARTS },

      addPart: (part) => set((state) => ({ parts: [...state.parts, part] })),

      removePart: (partId) =>
        set((state) => ({
          parts: state.parts.filter((p) => p.id !== partId),
        })),

      updatePart: (partId, updates) =>
        set((state) => ({
          parts: state.parts.map((p) =>
            p.id === partId ? { ...p, ...updates } : p
          ),
        })),

      addRobot: (robot) => set((state) => ({ robots: [...state.robots, robot] })),

      removeRobot: (robotId) =>
        set((state) => ({
          robots: state.robots.filter((r) => r.id !== robotId),
        })),

      updateRobot: (robotId, updates) => {
        const state = get();
        const robot = state.robots.find((r) => r.id === robotId);
        if (!robot) return;

        const updatedRobot = { ...robot, ...updates };

        const wasOverloaded = robot.isOverloaded;
        const isNowOverloaded = updatedRobot.isOverloaded;
        const severeOverloadThreshold = state.config.overloadRules.threshold * 1.5;

        if (!wasOverloaded && isNowOverloaded && updatedRobot.totalEnergy >= severeOverloadThreshold) {
          setTimeout(() => {
            get().createSevereOverloadAccident(robotId);
          }, 0);
        }

        set((state) => ({
          robots: state.robots.map((r) =>
            r.id === robotId ? updatedRobot : r
          ),
        }));
      },

      addCredits: (amount) =>
        set((state) => ({ credits: state.credits + amount })),

      spendCredits: (amount) => {
        const state = get();
        if (state.credits >= amount) {
          set({ credits: state.credits - amount });
          return true;
        }
        return false;
      },

      addMaterials: (amount) =>
        set((state) => ({ materials: state.materials + amount })),

      spendMaterials: (amount) => {
        const state = get();
        if (state.materials >= amount) {
          set({ materials: state.materials - amount });
          return true;
        }
        return false;
      },

      addMissionRecord: (record) =>
        set((state) => ({ missionRecords: [...state.missionRecords, record] })),

      addRepairRecord: (record) =>
        set((state) => ({ repairRecords: [...state.repairRecords, record] })),

      addAssemblyPlan: (plan) =>
        set((state) => ({ assemblyPlans: [...state.assemblyPlans, plan] })),

      removeAssemblyPlan: (planId) =>
        set((state) => ({
          assemblyPlans: state.assemblyPlans.filter((p) => p.id !== planId),
        })),

      updateConfig: (newConfig) =>
        set((state) => ({
          config: { ...state.config, ...newConfig },
        })),

      resetConfig: () => set({ config: DEFAULT_CONFIG }),

      setSelectedPart: (slot, part) =>
        set((state) => ({
          selectedParts: {
            ...state.selectedParts,
            [slot]: part,
          },
        })),

      clearSelectedParts: () => set({ selectedParts: { ...EMPTY_SELECTED_PARTS } }),

      recyclePart: (partId) => {
        const state = get();
        const part = state.parts.find((p) => p.id === partId);
        if (!part) return;

        const recycleRate = state.config.recyclingRates[part.rarity];
        const materialsGained = Math.floor(part.maxDurability * recycleRate);

        set((s) => ({
          parts: s.parts.filter((p) => p.id !== partId),
          materials: s.materials + materialsGained,
        }));
      },

      repairRobot: (robotId) => {
        const state = get();
        const robot = state.robots.find((r) => r.id === robotId);
        if (!robot) return { success: false, cost: 0, restored: 0 };

        const { repairRules } = state.config;
        
        if (robot.repairCount >= repairRules.maxRepairs) {
          return { success: false, cost: 0, restored: 0 };
        }

        const durabilityNeeded = robot.maxDurability - robot.durability;
        const cost = durabilityNeeded * repairRules.materialCostPerPoint;

        if (!state.spendMaterials(cost)) {
          return { success: false, cost, restored: 0 };
        }

        const successRate = clamp(
          repairRules.baseSuccessRate - robot.repairCount * repairRules.degradeRate,
          0.1,
          repairRules.baseSuccessRate
        );
        const success = Math.random() < successRate;

        let restored = 0;
        if (success) {
          restored = durabilityNeeded;
          state.updateRobot(robotId, {
            durability: robot.maxDurability,
            repairCount: robot.repairCount + 1,
          });
        } else {
          state.updateRobot(robotId, {
            repairCount: robot.repairCount + 1,
          });
          state.createRepairFailureAccident(robotId, robot.repairCount + 1);
        }

        const record: RepairRecord = {
          id: generateId(),
          robotId: robot.id,
          robotName: robot.name,
          materialCost: cost,
          success,
          durabilityRestored: restored,
          repairedAt: Date.now(),
        };
        state.addRepairRecord(record);

        return { success, cost, restored };
      },

      executeMission: (robotId, missionId) => {
        const state = get();
        const robot = state.robots.find((r) => r.id === robotId);
        const mission = MISSIONS.find((m) => m.id === missionId);

        if (!robot || !mission) {
          throw new Error('Robot or mission not found');
        }

        const adaptability = state.calculateAdaptability(robot, mission);
        const successChance = clamp(adaptability / 100, 0.1, 0.95);
        const success = Math.random() < successChance;

        let durabilityLoss = Math.floor(mission.difficulty * 5 * Math.random() + 5);
        if (robot.isOverloaded) {
          durabilityLoss += state.config.overloadRules.durabilityPenalty;
        }

        const newDurability = clamp(robot.durability - durabilityLoss, 0, robot.maxDurability);
        state.updateRobot(robotId, { durability: newDurability });

        if (!success) {
          state.createMissionFailureAccident(robotId, missionId, adaptability);
        }

        if (newDurability === 0) {
          state.createDurabilityZeroAccident(robotId);
        }

        let rewards = { credits: 0, materials: 0 };
        if (success) {
          rewards = {
            credits: mission.rewards.credits,
            materials: mission.rewards.materials,
          };
          state.addCredits(rewards.credits);
          state.addMaterials(rewards.materials);

          if (mission.rewards.blindBox) {
            const bonusParts = state.openBlindBox(mission.rewards.blindBox, true);
            bonusParts.forEach((p) => state.addPart(p));
          }
        }

        const record: MissionRecord = {
          id: generateId(),
          robotId: robot.id,
          robotName: robot.name,
          missionId: mission.id,
          missionName: mission.name,
          success,
          adaptability,
          rewards,
          durabilityLoss,
          completedAt: Date.now(),
        };
        state.addMissionRecord(record);

        return record;
      },

      calculateRobotStats: (parts) => {
        const state = get();
        return calcStats(parts, state.config);
      },

      calculateAdaptability: (robot, mission) => {
        const state = get();
        return calcAdapt(robot, mission, state.config);
      },

      generateRandomPart: (minRarity) => {
        const state = get();
        return generateRandomPart(state.config, minRarity);
      },

      openBlindBox: (type, free = false) => {
        const state = get();
        const price = BLIND_BOX_PRICES[type];

        if (!free && !state.spendCredits(price)) {
          return [];
        }

        const parts: Part[] = [];
        const count = type === 'legendary' ? 5 : type === 'epic' ? 4 : type === 'rare' ? 3 : 2;

        for (let i = 0; i < count; i++) {
          const part = generateRandomPart(state.config, type);
          parts.push(part);
        }

        return parts;
      },

      loadFromStorage: () => {},

      resetGame: () =>
        set({
          parts: [],
          robots: [],
          credits: INITIAL_CREDITS,
          materials: INITIAL_MATERIALS,
          missionRecords: [],
          repairRecords: [],
          assemblyPlans: [],
          accidentRecords: [],
          selectedParts: { ...EMPTY_SELECTED_PARTS },
        }),

      addAccidentRecord: (record) =>
        set((state) => ({
          accidentRecords: [...state.accidentRecords, record],
        })),

      analyzeAccident: (accidentId, causeId) => {
        const state = get();
        const accident = state.accidentRecords.find((a) => a.id === accidentId);
        if (!accident || accident.isAnalyzed) {
          return { accuracy: 0, isCorrect: false, tipsUnlocked: false, compensation: { credits: 0, materials: 0 } };
        }

        const cause = accident.causeOptions.find((c) => c.id === causeId);
        if (!cause) {
          return { accuracy: 0, isCorrect: false, tipsUnlocked: false, compensation: { credits: 0, materials: 0 } };
        }

        const accuracy = cause.accuracy;
        const isCorrect = cause.isCorrect;
        const tipsUnlocked = accuracy >= 60;
        const compensation = {
          credits: tipsUnlocked ? Math.floor(50 + accuracy * 2) : 0,
          materials: tipsUnlocked ? Math.floor(20 + accuracy) : 0,
        };

        set((s) => ({
          accidentRecords: s.accidentRecords.map((a) =>
            a.id === accidentId
              ? {
                  ...a,
                  selectedCauseId: causeId,
                  causeAccuracy: accuracy,
                  isAnalyzed: true,
                  preventionTipsUnlocked: tipsUnlocked,
                  compensation,
                }
              : a
          ),
        }));

        return { accuracy, isCorrect, tipsUnlocked, compensation };
      },

      claimAccidentCompensation: (accidentId) => {
        const state = get();
        const accident = state.accidentRecords.find((a) => a.id === accidentId);
        if (!accident || !accident.preventionTipsUnlocked || accident.compensationGiven) {
          return false;
        }

        state.addCredits(accident.compensation.credits);
        state.addMaterials(accident.compensation.materials);

        set((s) => ({
          accidentRecords: s.accidentRecords.map((a) =>
            a.id === accidentId ? { ...a, compensationGiven: true } : a
          ),
        }));

        return true;
      },

      createMissionFailureAccident: (robotId, missionId, adaptability) => {
        const state = get();
        const robot = state.robots.find((r) => r.id === robotId);
        const mission = MISSIONS.find((m) => m.id === missionId);
        if (!robot || !mission) return null;

        const causeOptions = generateCauseOptionsForMissionFailure(
          adaptability,
          robot.isOverloaded,
          robot.compatibilityIssues.length > 0,
          robot.durability,
          robot.maxDurability
        );

        const energyPeak = Math.floor(robot.totalEnergy * (1 + Math.random() * 0.3));

        const accident: AccidentRecord = {
          id: generateId(),
          type: 'mission_failure',
          robotId: robot.id,
          robotName: robot.name,
          robotSnapshot: createRobotSnapshot(robot),
          energyPeak,
          compatibilityConflicts: [...robot.compatibilityIssues],
          timeline: generateTimeline(
            'mission_failure',
            robot,
            mission.name,
            mission.difficulty,
            adaptability
          ),
          missionId: mission.id,
          missionName: mission.name,
          missionDifficulty: mission.difficulty,
          causeOptions,
          isAnalyzed: false,
          preventionTipsUnlocked: false,
          preventionTips: generatePreventionTips('mission_failure', causeOptions),
          compensationGiven: false,
          compensation: { credits: 0, materials: 0 },
          occurredAt: Date.now(),
        };

        state.addAccidentRecord(accident);
        return accident;
      },

      createRepairFailureAccident: (robotId, repairAttempts) => {
        const state = get();
        const robot = state.robots.find((r) => r.id === robotId);
        if (!robot) return null;

        const causeOptions = generateCauseOptionsForRepairFailure(
          repairAttempts,
          state.config.repairRules.maxRepairs
        );

        const energyPeak = Math.floor(robot.totalEnergy * (0.5 + Math.random() * 0.3));

        const accident: AccidentRecord = {
          id: generateId(),
          type: 'repair_failure',
          robotId: robot.id,
          robotName: robot.name,
          robotSnapshot: createRobotSnapshot(robot),
          energyPeak,
          compatibilityConflicts: [...robot.compatibilityIssues],
          timeline: generateTimeline('repair_failure', robot, undefined, undefined, undefined, repairAttempts),
          repairAttempts,
          causeOptions,
          isAnalyzed: false,
          preventionTipsUnlocked: false,
          preventionTips: generatePreventionTips('repair_failure', causeOptions),
          compensationGiven: false,
          compensation: { credits: 0, materials: 0 },
          occurredAt: Date.now(),
        };

        state.addAccidentRecord(accident);
        return accident;
      },

      createDurabilityZeroAccident: (robotId) => {
        const state = get();
        const robot = state.robots.find((r) => r.id === robotId);
        if (!robot) return null;

        const existingAccident = state.accidentRecords.find(
          (a) => a.type === 'durability_zero' && a.robotId === robotId && Date.now() - a.occurredAt < 60000
        );
        if (existingAccident) return null;

        const causeOptions = generateCauseOptionsForDurabilityZero(
          robot.isOverloaded,
          robot.compatibilityIssues.length > 0
        );

        const energyPeak = Math.floor(robot.totalEnergy * (1 + Math.random() * 0.2));

        const accident: AccidentRecord = {
          id: generateId(),
          type: 'durability_zero',
          robotId: robot.id,
          robotName: robot.name,
          robotSnapshot: createRobotSnapshot(robot),
          energyPeak,
          compatibilityConflicts: [...robot.compatibilityIssues],
          timeline: generateTimeline('durability_zero', robot),
          causeOptions,
          isAnalyzed: false,
          preventionTipsUnlocked: false,
          preventionTips: generatePreventionTips('durability_zero', causeOptions),
          compensationGiven: false,
          compensation: { credits: 0, materials: 0 },
          occurredAt: Date.now(),
        };

        state.addAccidentRecord(accident);
        return accident;
      },

      createSevereOverloadAccident: (robotId) => {
        const state = get();
        const robot = state.robots.find((r) => r.id === robotId);
        if (!robot) return null;

        const existingAccident = state.accidentRecords.find(
          (a) => a.type === 'severe_overload' && a.robotId === robotId && Date.now() - a.occurredAt < 120000
        );
        if (existingAccident) return null;

        const causeOptions = generateCauseOptionsForSevereOverload();

        const energyPeak = Math.floor(robot.totalEnergy * (1.2 + Math.random() * 0.3));

        const accident: AccidentRecord = {
          id: generateId(),
          type: 'severe_overload',
          robotId: robot.id,
          robotName: robot.name,
          robotSnapshot: createRobotSnapshot(robot),
          energyPeak,
          compatibilityConflicts: [...robot.compatibilityIssues],
          timeline: generateTimeline('severe_overload', robot),
          causeOptions,
          isAnalyzed: false,
          preventionTipsUnlocked: false,
          preventionTips: generatePreventionTips('severe_overload', causeOptions),
          compensationGiven: false,
          compensation: { credits: 0, materials: 0 },
          occurredAt: Date.now(),
        };

        state.addAccidentRecord(accident);
        return accident;
      },
    }),
    {
      name: 'robot-workshop-storage',
      partialize: (state) => ({
        parts: state.parts,
        robots: state.robots,
        credits: state.credits,
        materials: state.materials,
        missionRecords: state.missionRecords,
        repairRecords: state.repairRecords,
        assemblyPlans: state.assemblyPlans,
        accidentRecords: state.accidentRecords,
        config: state.config,
      }),
    }
  )
);
