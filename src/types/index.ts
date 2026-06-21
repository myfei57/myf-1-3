export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type PartType = 'head' | 'body' | 'arm' | 'leg' | 'core' | 'tool';

export type MissionType = 'transport' | 'cleaning' | 'rescue' | 'combat';

export interface Part {
  id: string;
  name: string;
  type: PartType;
  rarity: Rarity;
  weight: number;
  energy: number;
  skillSlots: number;
  compatibility: PartType[];
  setBonus: string | null;
  durability: number;
  maxDurability: number;
  description: string;
  icon: string;
}

export interface Robot {
  id: string;
  name: string;
  parts: Record<PartType, Part | null>;
  totalWeight: number;
  totalEnergy: number;
  totalSkillSlots: number;
  durability: number;
  maxDurability: number;
  repairCount: number;
  isOverloaded: boolean;
  compatibilityIssues: string[];
  activeSetBonuses: string[];
  createdAt: number;
}

export interface Mission {
  id: string;
  name: string;
  type: MissionType;
  difficulty: number;
  requirements: {
    weight?: number;
    energy?: number;
    skillSlots?: number;
    durability?: number;
    partTypes?: PartType[];
  };
  rewards: {
    credits: number;
    materials: number;
    blindBox?: Rarity;
  };
  description: string;
  icon: string;
}

export interface MissionRecord {
  id: string;
  robotId: string;
  robotName: string;
  missionId: string;
  missionName: string;
  success: boolean;
  adaptability: number;
  rewards: { credits: number; materials: number };
  durabilityLoss: number;
  completedAt: number;
}

export interface RepairRecord {
  id: string;
  robotId: string;
  robotName: string;
  materialCost: number;
  success: boolean;
  durabilityRestored: number;
  repairedAt: number;
}

export interface AssemblyPlan {
  id: string;
  name: string;
  parts: Record<PartType, Part | null>;
  savedAt: number;
}

export interface RarityConfig {
  name: string;
  probability: number;
  color: string;
  bgColor: string;
  glowColor: string;
}

export interface SetBonusConfig {
  name: string;
  description: string;
  requiredParts: number;
  effects: {
    weightBonus?: number;
    energyBonus?: number;
    skillBonus?: number;
    durabilityBonus?: number;
  };
}

export interface OverloadRules {
  threshold: number;
  durabilityPenalty: number;
  performancePenalty: number;
}

export interface RepairRules {
  baseSuccessRate: number;
  degradeRate: number;
  maxRepairs: number;
  materialCostPerPoint: number;
}

export interface MissionWeights {
  weight: number;
  energy: number;
  skillSlots: number;
  durability: number;
}

export interface GameConfig {
  rarities: Record<Rarity, RarityConfig>;
  setBonuses: Record<string, SetBonusConfig>;
  overloadRules: OverloadRules;
  repairRules: RepairRules;
  missionWeights: Record<MissionType, MissionWeights>;
  recyclingRates: Record<Rarity, number>;
}

export type AccidentType = 'mission_failure' | 'repair_failure' | 'severe_overload' | 'durability_zero';

export interface PartStateSnapshot {
  partId: string;
  partName: string;
  partType: PartType;
  rarity: Rarity;
  durability: number;
  maxDurability: number;
  weight: number;
  energy: number;
}

export interface TimelineEvent {
  id: string;
  timestamp: number;
  type: 'info' | 'warning' | 'critical' | 'decision';
  title: string;
  description: string;
  data?: Record<string, unknown>;
}

export interface AccidentCauseOption {
  id: string;
  label: string;
  description: string;
  isCorrect: boolean;
  accuracy: number;
}

export interface PreventionTip {
  id: string;
  title: string;
  description: string;
}

export interface AccidentRecord {
  id: string;
  type: AccidentType;
  robotId: string;
  robotName: string;
  robotSnapshot: {
    totalWeight: number;
    totalEnergy: number;
    totalSkillSlots: number;
    durability: number;
    maxDurability: number;
    isOverloaded: boolean;
    compatibilityIssues: string[];
    parts: Record<PartType, PartStateSnapshot | null>;
  };
  energyPeak: number;
  compatibilityConflicts: string[];
  timeline: TimelineEvent[];
  missionId?: string;
  missionName?: string;
  missionDifficulty?: number;
  repairAttempts?: number;
  causeOptions: AccidentCauseOption[];
  selectedCauseId?: string;
  causeAccuracy?: number;
  isAnalyzed: boolean;
  preventionTipsUnlocked: boolean;
  preventionTips: PreventionTip[];
  compensationGiven: boolean;
  compensation: {
    credits: number;
    materials: number;
  };
  occurredAt: number;
}

export interface GameState {
  parts: Part[];
  robots: Robot[];
  credits: number;
  materials: number;
  missionRecords: MissionRecord[];
  repairRecords: RepairRecord[];
  assemblyPlans: AssemblyPlan[];
  accidentRecords: AccidentRecord[];
  config: GameConfig;
  selectedParts: Record<PartType, Part | null>;
}

export interface GameActions {
  addPart: (part: Part) => void;
  removePart: (partId: string) => void;
  updatePart: (partId: string, updates: Partial<Part>) => void;
  addRobot: (robot: Robot) => void;
  removeRobot: (robotId: string) => void;
  updateRobot: (robotId: string, updates: Partial<Robot>) => void;
  addCredits: (amount: number) => void;
  spendCredits: (amount: number) => boolean;
  addMaterials: (amount: number) => void;
  spendMaterials: (amount: number) => boolean;
  addMissionRecord: (record: MissionRecord) => void;
  addRepairRecord: (record: RepairRecord) => void;
  addAssemblyPlan: (plan: AssemblyPlan) => void;
  removeAssemblyPlan: (planId: string) => void;
  updateConfig: (config: Partial<GameConfig>) => void;
  resetConfig: () => void;
  setSelectedPart: (slot: PartType, part: Part | null) => void;
  clearSelectedParts: () => void;
  recyclePart: (partId: string) => void;
  repairRobot: (robotId: string) => { success: boolean; cost: number; restored: number };
  executeMission: (robotId: string, missionId: string) => MissionRecord;
  calculateRobotStats: (parts: Record<PartType, Part | null>) => {
    totalWeight: number;
    totalEnergy: number;
    totalSkillSlots: number;
    maxDurability: number;
    isOverloaded: boolean;
    compatibilityIssues: string[];
    activeSetBonuses: string[];
  };
  calculateAdaptability: (robot: Robot, mission: Mission) => number;
  generateRandomPart: (minRarity?: Rarity) => Part;
  openBlindBox: (type: Rarity, free?: boolean) => Part[];
  loadFromStorage: () => void;
  resetGame: () => void;
  addAccidentRecord: (record: AccidentRecord) => void;
  analyzeAccident: (accidentId: string, causeId: string) => {
    accuracy: number;
    isCorrect: boolean;
    tipsUnlocked: boolean;
    compensation: { credits: number; materials: number };
  };
  claimAccidentCompensation: (accidentId: string) => boolean;
  createMissionFailureAccident: (robotId: string, missionId: string, adaptability: number) => AccidentRecord | null;
  createRepairFailureAccident: (robotId: string, repairAttempts: number) => AccidentRecord | null;
  createDurabilityZeroAccident: (robotId: string) => AccidentRecord | null;
  createSevereOverloadAccident: (robotId: string) => AccidentRecord | null;
}

export type Store = GameState & GameActions;
