export interface AuthCookies {
  cookieHeader: string;
  gclubsess?: string | null;
  oryKratosSession?: string | null;
  cfClearance?: string | null;
  userAgent?: string | null;
}

export interface AuthStatusEvent {
  stage: string;
  message: string;
  url?: string | null;
}

export interface PlayerInfo {
  id: string;
  prime?: boolean;
  verified?: boolean;
  wins?: number;
  level?: number;
  subscriber?: boolean;
  medals?: number[];
  steamTimeInMonths?: number;
  csPlaytimeInHours?: number;
}

export interface RankedCriteria {
  key: string;
  type: string;
  value: string;
  instructionsModalSlug?: string | null;
  pass: boolean;
}

export interface RankedQueue {
  id: number;
  name: string;
  icon?: string;
  color?: string;
  order?: number;
  totalPlayersToStartGame?: number;
  maxSquadPlayers?: number;
  isActive?: boolean;
  isOpen?: boolean;
  passAllCriterias?: boolean;
  criterias?: RankedCriteria[];
  image?: {
    small?: string;
    medium?: string;
    full?: string;
    background?: string;
  };
  type?: {
    id: number;
    key: string;
  };
  [key: string]: unknown;
}

export interface RankedEligibilityResponse {
  status?: number;
  data: {
    player: PlayerInfo;
    rankeds: RankedQueue[];
  };
}

export interface PlayerStatItem {
  stat: string;
  value: number | string;
}

export interface PlayerCard {
  avatar?: string;
  countryFlag?: string;
  currentMonthMatchesHistory?: {
    loss: number;
    matches: number;
    wins: number;
  };
  currentSeasonPosition?: number;
  featuredMedal?: {
    color?: string;
    id?: string;
    image?: string;
    name?: string;
  };
  isCalibrating?: boolean;
  isMajorPlayer?: boolean;
  isMuted?: number;
  isOfficial?: boolean;
  isPrime?: boolean;
  isPro?: boolean;
  isTrusted?: boolean;
  level?: number;
  mainRole?: {
    gaming_role_id?: string;
    role?: string;
    role_order?: string;
  };
  name?: string;
  playerFrame?: string;
  playerId?: string;
  playerNick?: string;
  realNick?: string | null;
  stats?: PlayerStatItem[];
  streaming?: {
    live?: boolean;
    name?: string;
  };
  subscription?: string;
  verified?: boolean;
  [key: string]: unknown;
}

export interface PlayerProfileBundle {
  playerId: string;
  rankedEligibility: RankedEligibilityResponse;
  playerCard: PlayerCard;
}

export interface PersistedSession {
  cookies: AuthCookies;
  cachedProfile?: PlayerProfileBundle | null;
}

export interface LogEntry {
  id: number;
  timestamp: string;
  level: "info" | "success" | "warn" | "error";
  message: string;
  detail?: string;
}
