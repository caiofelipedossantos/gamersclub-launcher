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

export interface SearchPlayersRequest {
  perPage: number;
  page: number;
  keyword: string;
  role: string;
  badge: string;
  medal: string;
  min_level: number;
  max_level: number;
  is_available: boolean | null;
  is_banned: boolean;
  is_official: boolean;
  gender: string;
}

export interface SearchPlayerRole {
  id?: number;
  name: string;
  order?: number;
}

export interface SearchPlayerItem {
  id: string | number;
  nick: string;
  avatar?: string;
  level?: number;
  nationality?: string | null;
  is_verified?: boolean;
  is_official?: boolean;
  is_banned?: boolean;
  is_vac_ban?: boolean;
  is_subscriber?: boolean;
  is_online?: boolean;
  is_available?: boolean;
  is_current_user?: boolean;
  friend_status?: number | null;
  featured_medal?: {
    id?: number;
    name?: string;
    image?: string;
  } | null;
  medals?: Array<Record<string, unknown>> | number;
  roles?: Array<SearchPlayerRole | string>;
  stats?: {
    kdr?: number;
    accuracy?: number;
    hs?: number;
  } | null;
  reputation?: number;
  teams?: Array<{
    id?: string;
    name?: string;
    tag?: string;
    avatar?: string;
  }>;
  [key: string]: unknown;
}

export interface BoxHistoryStat {
  stat: string;
  value: string | number;
}

export interface BoxHistoryServer {
  key: string;
  value: string;
}

export interface BoxHistoryHitbox {
  head?: number;
  chest?: number;
  stomach?: number;
  leftArm?: number;
  rightArm?: number;
  leftLeg?: number;
  rightLeg?: number;
}

export interface BoxHistoryFilterResponse {
  servers?: BoxHistoryServer[];
  stat?: BoxHistoryStat[];
  matches?: {
    wins: number;
    loss: number;
    matches: number;
  };
  character?: {
    totalHits?: number;
    hitbox?: BoxHistoryHitbox;
  };
  monthMatches?: Array<Record<string, unknown>>;
}

export interface BoxHistoryResponse extends BoxHistoryFilterResponse {
  months?: string[];
}

export interface LobbyMember {
  id?: string;
  nick: string;
  avatar?: string;
  level?: string | number;
  kdr?: number;
}

export interface LobbyRoomRaw {
  idadmin?: string;
  restriction?: string;
  hasPassword?: boolean;
  minLevelToJoin?: number;
  maxLevelToJoin?: number;
  region?: string;
  game?: string;
  preVetoedMaps?: string;
  timeElapsedSinceCreatedAt?: string | number;
  clanAvatar?: string;
  lobbyID: number | string;
  members?: Record<string, LobbyMember>;
  numberOfPlayers?: number;
  level?: number;
}

export interface LobbyListResponse {
  success?: boolean;
  message?: string;
  lobbyList?: {
    lobbys?: Record<string, LobbyRoomRaw>;
    lobbyOn?: boolean;
    inLobby?: boolean;
    inMM?: boolean;
  };
}

export interface JoinRoomMember {
  idplayer: string;
  idlobby_room?: string;
  avatar?: string;
  nick: string;
  country?: string;
  steamId64?: string;
  gcid?: string;
  level?: string | number;
  kdr?: number;
  isPrime?: string | boolean;
  isVerified?: string | boolean;
  medalha_name?: string;
  matchmakingLevel?: number;
  firepower?: number;
  teamwork?: number;
  playerFrame?: string;
  reputation?: string | number;
}

export interface JoinRoomResponse {
  success: boolean;
  message?: string | null;
  lobby?: {
    lobbyID: string;
    status?: string;
    restriction?: string;
    idadmin?: string;
    game?: string;
    minLevelToJoin?: string | number;
    maxLevelToJoin?: string | number;
    region?: string;
    clanAvatar?: string;
    hasPassword?: boolean;
    [key: string]: unknown;
  };
  members?: Record<string, JoinRoomMember>;
  admin?: JoinRoomMember;
  preVetoedMaps?: string[];
  token?: {
    id?: number;
    exp?: number;
    type?: number;
    room?: number;
    token?: string;
  };
}

export interface LogEntry {
  id: number;
  timestamp: string;
  level: "info" | "success" | "warn" | "error";
  message: string;
  detail?: string;
}
