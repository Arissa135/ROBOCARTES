export type Tier = 'gangsa' | 'perak' | 'emas';

export type GameStage =
  | 'login'
  | 'gangsa-prep'
  | 'perak-prep'
  | 'activity1'
  | 'play'
  | 'victory';

export type CameraMode = 'follow' | 'orbit' | 'topdown';

export interface GridPoint {
  x: number;
  y: number;
}

export type CollectibleType = 'star' | 'crystal' | 'battery' | 'magnet' | 'ring';

export interface CollectibleSpec {
  x: number;
  y: number;
  type: CollectibleType;
  aerial?: boolean;
}

export interface BoostPadSpec {
  x: number;
  y: number;
}

export interface SpringPadSpec {
  x: number;
  y: number;
}

export interface ObstacleSpec {
  x: number;
  y: number;
  tall?: boolean;
}

export type BeaconQuestionKind = 'mcq' | 'fill' | 'match' | 'truefalse';

export interface BeaconMatchPair {
  id: string;
  left: string;
  right: string;
}

export interface BeaconSpec {
  id: string;
  x: number;
  y: number;
  label: string;
  standard: 'SK 7.1.1' | 'SK 7.1.2' | 'SK 7.1.3';
  kind: BeaconQuestionKind;
  demoFrom: GridPoint;
  showTriangle: boolean;
  prompt: string;
  hint: string;
  explanation?: string;
  options?: string[];
  correct?: string;
  blankPrefix?: string;
  blankSuffix?: string;
  blankPlaceholder?: string;
  acceptedAnswers?: string[];
  matchPairs?: BeaconMatchPair[];
}

export interface HazardSpec {
  x: number;
  y: number;
  patrolAxis?: 'x' | 'y';
  patrolRange?: number;
  speed?: number;
}

export interface QuestionItem {
  standard: string;
  title: string;
  desc: string;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  hint: string;
  options: string[];
  correct: string;
  explanation: string;
  collectibles: CollectibleSpec[];
  boostPads: BoostPadSpec[];
  springPads?: SpringPadSpec[];
  obstacles?: ObstacleSpec[];
  hazards: HazardSpec[];
}

export interface FlashcardItem {
  id: number;
  topic: '7.1.1' | '7.1.2' | '7.1.3' | '7.1.4';
  title: string;
  front: string;
  back: string;
  demoA: GridPoint;
  demoB: GridPoint;
}

export interface RecapSlide {
  badge: string;
  title: string;
  summary: string;
  highlights: {
    label: string;
    detail: string;
    tone: 'rose' | 'sky' | 'purple' | 'emerald';
  }[];
  demoA: GridPoint;
  demoB: GridPoint;
  showTriangle: boolean;
}

export interface StudentRecord {
  tarikh: string;
  nama: string;
  kelas: string;
  tahap: string;
  markah: number;
  soalanBetul: number;
  jumlahSoalan: number;
}

export interface LiveTelemetry {
  robotX: number;
  robotY: number;
  distanceToGem: number;
  nearGem: boolean;
  collectiblesRemaining: number;
  totalCollectibles: number;
  turboSeconds: number;
  magnetSeconds: number;
  dashCooldown: number;
  runnerMode: boolean;
  runnerLane: -1 | 0 | 1;
  runnerDistance: number;
  missionProgress: number;
  isSliding: boolean;
}
