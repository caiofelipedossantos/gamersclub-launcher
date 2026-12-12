import * as protobuf from "protobufjs/minimal";

const $Reader = protobuf.Reader;
const $Writer = protobuf.Writer;

function readVarintNum(reader: protobuf.Reader, signed = false): number {
  const val = signed ? reader.int64() : reader.uint64();
  if (typeof val === "number") return val;
  const maybeLong = val as unknown as { toNumber?: () => number };
  if (maybeLong && typeof maybeLong.toNumber === "function") {
    return maybeLong.toNumber();
  }
  return Number(val);
}

interface Codec<T = Record<string, unknown>> {
  encode?: (msg: T, writer?: protobuf.Writer) => protobuf.Writer;
  decode: (reader: protobuf.Reader | Uint8Array, length?: number) => T;
}

const Auth: Codec<{ id?: number; exp?: number; token?: string }> = {
  encode(msg, writer = $Writer.create()) {
    if (msg.id != null) writer.uint32(8).uint64(msg.id);
    if (msg.exp != null) writer.uint32(16).int64(msg.exp);
    if (msg.token != null) writer.uint32(26).string(String(msg.token));
    return writer;
  },
  decode(reader, length) {
    const r = reader instanceof $Reader ? reader : $Reader.create(reader);
    const end = length === undefined ? r.len : r.pos + length;
    const m: { id?: number; exp?: number; token?: string } = {};
    while (r.pos < end) {
      const tag = r.uint32();
      switch (tag >>> 3) {
        case 1:
          m.id = readVarintNum(r, false);
          break;
        case 2:
          m.exp = readVarintNum(r, true);
          break;
        case 3:
          m.token = r.string();
          break;
        default:
          r.skipType(tag & 7);
          break;
      }
    }
    return m;
  },
};

const NeedAuth: Codec<Record<string, unknown>> = {
  encode(msg, writer = $Writer.create()) {
    if (msg.need != null) writer.uint32(8).bool(Boolean(msg.need));
    if (msg.fail != null) writer.uint32(16).bool(Boolean(msg.fail));
    return writer;
  },
  decode(reader, length) {
    const r = reader instanceof $Reader ? reader : $Reader.create(reader);
    const end = length === undefined ? r.len : r.pos + length;
    const m = { need: false, fail: false };
    while (r.pos < end) {
      const tag = r.uint32();
      switch (tag >>> 3) {
        case 1:
          m.need = r.bool();
          break;
        case 2:
          m.fail = r.bool();
          break;
        default:
          r.skipType(tag & 7);
          break;
      }
    }
    return m;
  },
};

const LobbyMember: Codec<Record<string, unknown>> = {
  encode(msg, writer = $Writer.create()) {
    if (msg.id != null) writer.uint32(8).uint64(Number(msg.id));
    if (msg.nick != null) writer.uint32(18).string(String(msg.nick));
    if (msg.avatar != null) writer.uint32(26).string(String(msg.avatar));
    if (msg.country != null) writer.uint32(34).string(String(msg.country));
    if (msg.level != null) writer.uint32(40).int32(Number(msg.level));
    if (msg.isPremium != null) writer.uint32(48).bool(Boolean(msg.isPremium));
    if (msg.isPlus != null) writer.uint32(56).bool(Boolean(msg.isPlus));
    if (msg.isPrime != null) writer.uint32(64).bool(Boolean(msg.isPrime));
    if (msg.isVerified != null) writer.uint32(72).bool(Boolean(msg.isVerified));
    if (msg.isOfficial != null) writer.uint32(80).bool(Boolean(msg.isOfficial));
    if (msg.kdr != null) writer.uint32(93).float(Number(msg.kdr));
    if (msg.medalhaId != null) writer.uint32(96).uint32(Number(msg.medalhaId));
    if (msg.medalhaName != null) writer.uint32(106).string(String(msg.medalhaName));
    if (msg.steamId64 != null) writer.uint32(114).string(String(msg.steamId64));
    if (msg.playerFrame != null) writer.uint32(122).string(String(msg.playerFrame));
    if (msg.isCalibrating != null) writer.uint32(128).bool(Boolean(msg.isCalibrating));
    if (msg.isMuted != null) writer.uint32(136).int32(Number(msg.isMuted));
    if (msg.currentSeasonPosition != null) writer.uint32(144).int32(Number(msg.currentSeasonPosition));
    if (msg.position != null) writer.uint32(154).string(String(msg.position));
    if (msg.isMajorPlayer != null) writer.uint32(160).bool(Boolean(msg.isMajorPlayer));
    if (msg.gcid != null) writer.uint32(170).string(String(msg.gcid));
    if (msg.isPro != null) writer.uint32(176).bool(Boolean(msg.isPro));
    if (msg.matchmakingLevel != null) writer.uint32(184).int32(Number(msg.matchmakingLevel));
    if (msg.firepower != null) writer.uint32(197).float(Number(msg.firepower));
    if (msg.teamwork != null) writer.uint32(205).float(Number(msg.teamwork));
    return writer;
  },
  decode(reader, length) {
    const r = reader instanceof $Reader ? reader : $Reader.create(reader);
    const end = length === undefined ? r.len : r.pos + length;
    const m: Record<string, unknown> = {};
    while (r.pos < end) {
      const tag = r.uint32();
      switch (tag >>> 3) {
        case 1: m.id = readVarintNum(r, false); break;
        case 2: m.nick = r.string(); break;
        case 3: m.avatar = r.string(); break;
        case 4: m.country = r.string(); break;
        case 5: m.level = r.int32(); break;
        case 6: m.isPremium = r.bool(); break;
        case 7: m.isPlus = r.bool(); break;
        case 8: m.isPrime = r.bool(); break;
        case 9: m.isVerified = r.bool(); break;
        case 10: m.isOfficial = r.bool(); break;
        case 11: m.kdr = Number(r.float().toFixed(2)); break;
        case 12: m.medalhaId = r.uint32(); break;
        case 13: m.medalhaName = r.string(); break;
        case 14: m.steamId64 = r.string(); break;
        case 15: m.playerFrame = r.string(); break;
        case 16: m.isCalibrating = r.bool(); break;
        case 17: m.isMuted = r.int32(); break;
        case 18: m.currentSeasonPosition = r.int32(); break;
        case 19: m.position = r.string(); break;
        case 20: m.isMajorPlayer = r.bool(); break;
        case 21: m.gcid = r.string(); break;
        case 22: m.isPro = r.bool(); break;
        case 23: m.matchmakingLevel = r.int32(); break;
        case 24: m.firepower = Number(r.float().toFixed(2)); break;
        case 25: m.teamwork = Number(r.float().toFixed(2)); break;
        default: r.skipType(tag & 7); break;
      }
    }
    return m;
  },
};

const LobbyInfo: Codec<Record<string, unknown>> = {
  encode(msg, writer = $Writer.create()) {
    if (msg.id != null) writer.uint32(8).uint64(Number(msg.id));
    if (msg.status != null) writer.uint32(16).uint32(Number(msg.status));
    if (msg.type != null) writer.uint32(24).uint32(Number(msg.type));
    if (msg.restriction != null) writer.uint32(32).uint32(Number(msg.restriction));
    if (msg.teamid != null) writer.uint32(40).uint64(Number(msg.teamid));
    if (msg.adminid != null) writer.uint32(48).uint64(Number(msg.adminid));
    if (msg.level != null) writer.uint32(56).int32(Number(msg.level));
    if (msg.trainingMode != null) writer.uint32(64).bool(Boolean(msg.trainingMode));
    if (msg.inMatchmaking != null) writer.uint32(72).bool(Boolean(msg.inMatchmaking));
    if (msg.clan != null) writer.uint32(82).string(String(msg.clan));
    if (msg.hasAdmin != null) writer.uint32(88).bool(Boolean(msg.hasAdmin));
    if (msg.playerid != null) writer.uint32(96).uint64(Number(msg.playerid));
    if (msg.hash != null) writer.uint32(106).string(String(msg.hash));
    if (Array.isArray(msg.members)) {
      for (const mb of msg.members) {
        LobbyMember.encode?.(mb as Record<string, unknown>, writer.uint32(114).fork()).ldelim();
      }
    }
    if (msg.hasPassword != null) writer.uint32(120).bool(Boolean(msg.hasPassword));
    if (msg.password != null) writer.uint32(130).string(String(msg.password));
    if (msg.adminVictorySequence != null) writer.uint32(136).uint32(Number(msg.adminVictorySequence));
    if (msg.minLevelToJoin != null) writer.uint32(144).int32(Number(msg.minLevelToJoin));
    if (msg.maxLevelToJoin != null) writer.uint32(152).int32(Number(msg.maxLevelToJoin));
    if (msg.preVetoedMaps != null) writer.uint32(162).string(String(msg.preVetoedMaps));
    if (msg.game != null) writer.uint32(170).string(String(msg.game));
    return writer;
  },
  decode(reader, length) {
    const r = reader instanceof $Reader ? reader : $Reader.create(reader);
    const end = length === undefined ? r.len : r.pos + length;
    const m: Record<string, unknown> & { members: unknown[] } = { members: [] };
    while (r.pos < end) {
      const tag = r.uint32();
      switch (tag >>> 3) {
        case 1: m.id = readVarintNum(r, false); break;
        case 2: m.status = r.uint32(); break;
        case 3: m.type = r.uint32(); break;
        case 4: m.restriction = r.uint32(); break;
        case 5: m.teamid = readVarintNum(r, false); break;
        case 6: m.adminid = readVarintNum(r, false); break;
        case 7: m.level = r.int32(); break;
        case 8: m.trainingMode = r.bool(); break;
        case 9: m.inMatchmaking = r.bool(); break;
        case 10: m.clan = r.string(); break;
        case 11: m.hasAdmin = r.bool(); break;
        case 12: m.playerid = readVarintNum(r, false); break;
        case 13: m.hash = r.string(); break;
        case 14: m.members.push(LobbyMember.decode(r, r.uint32())); break;
        case 15: m.hasPassword = r.bool(); break;
        case 16: m.password = r.string(); break;
        case 17: m.adminVictorySequence = r.uint32(); break;
        case 18: m.minLevelToJoin = r.int32(); break;
        case 19: m.maxLevelToJoin = r.int32(); break;
        case 20: m.preVetoedMaps = r.string(); break;
        case 21: m.game = r.string(); break;
        default: r.skipType(tag & 7); break;
      }
    }
    return m;
  },
};

const LobbyMemberChange: Codec<Record<string, unknown>> = {
  decode(reader, length) {
    const r = reader instanceof $Reader ? reader : $Reader.create(reader);
    const end = length === undefined ? r.len : r.pos + length;
    const m: Record<string, unknown> & { members: unknown[] } = { members: [] };
    while (r.pos < end) {
      const tag = r.uint32();
      switch (tag >>> 3) {
        case 1: m.lobbyid = readVarintNum(r, false); break;
        case 2: m.playerid = readVarintNum(r, false); break;
        case 3: m.nick = r.string(); break;
        case 4: m.msg = r.string(); break;
        case 5: m.members.push(LobbyMember.decode(r, r.uint32())); break;
        default: r.skipType(tag & 7); break;
      }
    }
    return m;
  },
};

const LobbyRemove: Codec<Record<string, unknown>> = {
  decode(reader, length) {
    const r = reader instanceof $Reader ? reader : $Reader.create(reader);
    const end = length === undefined ? r.len : r.pos + length;
    const m: Record<string, unknown> = {};
    while (r.pos < end) {
      const tag = r.uint32();
      switch (tag >>> 3) {
        case 1: m.lobbyid = readVarintNum(r, false); break;
        case 2: m.preReady = r.bool(); break;
        case 3: m.reason = r.string(); break;
        default: r.skipType(tag & 7); break;
      }
    }
    return m;
  },
};

const LobbyGame: Codec<Record<string, unknown>> = {
  decode(reader, length) {
    const r = reader instanceof $Reader ? reader : $Reader.create(reader);
    const end = length === undefined ? r.len : r.pos + length;
    const m: Record<string, unknown> = {};
    while (r.pos < end) {
      const tag = r.uint32();
      switch (tag >>> 3) {
        case 1: m.gameid = readVarintNum(r, false); break;
        case 2: m.lobbyid = readVarintNum(r, false); break;
        case 3: m.challengedid = readVarintNum(r, false); break;
        case 4: m.date = r.string(); break;
        default: r.skipType(tag & 7); break;
      }
    }
    return m;
  },
};

export function decodeGenericFields(
  reader: protobuf.Reader | Uint8Array,
  length?: number,
  depth = 0
): Record<number, unknown> {
  const r = reader instanceof $Reader ? reader : $Reader.create(reader);
  const end = length === undefined ? r.len : r.pos + length;
  const out: Record<number, unknown> = {};
  while (r.pos < end) {
    const tag = r.uint32();
    const fieldNo = tag >>> 3;
    const wireType = tag & 7;
    let val: unknown;
    try {
      if (wireType === 0) {
        val = readVarintNum(r, false);
      } else if (wireType === 1) {
        val = r.fixed64();
      } else if (wireType === 2) {
        const bytes = r.bytes();
        const asHex = Array.from(bytes)
          .map((b) => b.toString(16).padStart(2, "0"))
          .join(" ");
        try {
          const str = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
          if (/^[\x20-\x7E\u00A0-\u00FF\n\r\t]*$/.test(str)) {
            val = str;
          } else if (depth < 2 && bytes.length > 0) {
            val = {
              _nestedWire: decodeGenericFields($Reader.create(bytes), bytes.length, depth + 1),
              _hex: asHex,
            };
          } else {
            val = `[bytes:${bytes.length} | hex:${asHex}]`;
          }
        } catch {
          val = `[bytes:${bytes.length} | hex:${asHex}]`;
        }
      } else if (wireType === 5) {
        val = Number(r.float().toFixed(4));
      } else {
        r.skipType(wireType);
        continue;
      }
    } catch {
      break;
    }

    if (out[fieldNo] !== undefined) {
      if (!Array.isArray(out[fieldNo])) out[fieldNo] = [out[fieldNo]];
      (out[fieldNo] as unknown[]).push(val);
    } else {
      out[fieldNo] = val;
    }
  }
  return out;
}

export const EVENT_FIELD_MAP: Record<number, [string, Codec | null]> = {
  1: ["need", NeedAuth],
  2: ["notification", null],
  3: ["alert", null],
  4: ["onlineswitch", null],
  5: ["campNeedauth", null],
  6: ["campCheckvetos", null],
  7: ["campCheckchat", null],
  8: ["campOnlineinmatch", null],
  9: ["campMatchready", null],
  10: ["campNeedupdate", null],
  11: ["campUpdateScore", null],
  15: ["invitedToLobby", null],
  16: ["inviteToLobbyCanceled", null],
  17: ["inviteToLobbyAccepted", null],
  18: ["inviteToLobbyRefused", null],
  19: ["inviteToLobbyExpired", null],
  25: ["lobbyRegister", null],
  26: ["lobbyUnregister", null],
  27: ["lobbyPreReadyStart", null],
  28: ["lobbyPreReadyChange", null],
  29: ["lobbyPreReadyFail", null],
  30: ["lobbyUpdateMMPlayers", null],
  31: ["lobbyPickTeamPlayerPick", null],
  32: ["lobbyPickTeamStart", null],
  35: ["lobbyCreate", LobbyInfo],
  36: ["lobbyUpdate", LobbyInfo],
  37: ["lobbyPrivateUpdate", LobbyInfo],
  38: ["lobbyMemberKicked", LobbyMemberChange],
  39: ["lobbyMemberJoin", LobbyMemberChange],
  40: ["lobbyMemberLeft", LobbyMemberChange],
  42: ["lobbyExpire", LobbyRemove],
  43: ["lobbyRemove", LobbyRemove],
  44: ["lobbyRemoveGame", null],
  45: ["lobbyFinishGame", null],
  46: ["lobbyInGame", LobbyGame],
  47: ["lobbyLiveGame", LobbyGame],
  50: ["lobbyInviteChallenge", null],
  51: ["lobbyStartLobbyGame", null],
  60: ["lobbyClientChat", null],
  61: ["lobbyNotify", null],
  70: ["lobbyGamePlayerReady", null],
  71: ["lobbyGameStart", null],
  72: ["lobbyGameVetos", null],
  73: ["lobbyGameModeChange", null],
  74: ["lobbyGameModeChangeRequest", null],
  75: ["lobbyGameServerWaiting", null],
  76: ["lobbyGameServerReady", null],
  77: ["lobbyGameRemoved", null],
  78: ["lobbyGameFinished", null],
  80: ["lobbyComplete", null],
  90: ["liveTwitch", null],
  99: ["chatData", null],
  100: ["recreateLobby", null],
  101: ["genericChatRegister", null],
  102: ["genericChatUnregister", null],
  103: ["clientGenericChat", null],
  110: ["squadRegister", null],
  111: ["squadUnregister", null],
  112: ["squadMemberJoin", null],
  113: ["squadMemberLeft", null],
  114: ["squadMemberKicked", null],
  115: ["squadEnteredQueue", null],
  116: ["squadPlayerQuitQueue", null],
  117: ["squadNeedauth", null],
  118: ["squadQueueTimeout", null],
  119: ["squadMemberInactive", null],
};

export interface OriginalProtobufRuntime {
  Event: {
    decode: (buf: Uint8Array) => unknown;
    toObject: (msg: unknown, opts: Record<string, unknown>) => Record<string, unknown>;
  };
}

let originalSchemaRuntime: OriginalProtobufRuntime | null = null;

export function loadOriginalProtobufFromText(text: string): boolean {
  const mod: { exports: { protobuf?: OriginalProtobufRuntime } } = { exports: {} };
  const fn = new Function("require", "module", "exports", text);
  fn(
    (dep: string) => {
      if (dep === "protobufjs/minimal") return protobuf;
      throw new Error(`Dependência não esperada: ${dep}`);
    },
    mod,
    mod.exports
  );

  if (mod.exports?.protobuf?.Event) {
    originalSchemaRuntime = mod.exports.protobuf;
    return true;
  }
  return false;
}

export const GCProto = {
  Auth,
  NeedAuth,
  LobbyMember,
  LobbyInfo,
  LobbyMemberChange,
  LobbyRemove,
  LobbyGame,
  EventClient: {
    encode(message: {
      auth?: { id?: number; exp?: number; token?: string };
      authlobby?: { id?: number; exp?: number; type?: number; room?: number; token?: string };
    }) {
      const writer = $Writer.create();
      if (message.auth != null) {
        Auth.encode?.(message.auth, writer.uint32(10).fork()).ldelim();
      }
      if (message.authlobby != null) {
        const w = writer.uint32(34).fork();
        if (message.authlobby.id != null) w.uint32(8).uint64(message.authlobby.id);
        if (message.authlobby.exp != null) w.uint32(16).int64(message.authlobby.exp);
        if (message.authlobby.type != null) w.uint32(24).uint32(message.authlobby.type);
        if (message.authlobby.room != null) w.uint32(32).uint64(message.authlobby.room);
        if (message.authlobby.token != null) w.uint32(42).string(String(message.authlobby.token));
        w.ldelim();
      }
      return writer;
    },
    decode(reader: protobuf.Reader | Uint8Array, length?: number) {
      const r = reader instanceof $Reader ? reader : $Reader.create(reader);
      const end = length === undefined ? r.len : r.pos + length;
      const m: Record<string, unknown> = {};
      while (r.pos < end) {
        const tag = r.uint32();
        switch (tag >>> 3) {
          case 1:
            m.auth = Auth.decode(r, r.uint32());
            m.event = "auth";
            break;
          default:
            r.skipType(tag & 7);
            break;
        }
      }
      return m;
    },
  },
  Event: {
    encode(message: Record<string, unknown>) {
      const writer = $Writer.create();
      for (const [fieldNoStr, [name, codec]] of Object.entries(EVENT_FIELD_MAP)) {
        if (message[name] != null && codec?.encode) {
          const tag = (Number(fieldNoStr) << 3) | 2;
          codec.encode(message[name] as Record<string, unknown>, writer.uint32(tag).fork()).ldelim();
        }
      }
      return writer;
    },
    decode(uint8: Uint8Array): Record<string, unknown> {
      let rawWire: Record<number, unknown> | null = null;
      try {
        rawWire = decodeGenericFields($Reader.create(uint8), uint8.length);
      } catch {
        rawWire = null;
      }

      if (originalSchemaRuntime?.Event) {
        const decoded = originalSchemaRuntime.Event.decode(uint8);
        const obj = originalSchemaRuntime.Event.toObject(decoded, {
          longs: Number,
          enums: String,
          defaults: false,
          oneofs: true,
        });
        if (!obj.event && rawWire) {
          obj.event = "unmapped_or_raw";
          obj.unmapped_or_raw = rawWire;
        }
        return obj;
      }

      const reader = $Reader.create(uint8);
      const m: Record<string, unknown> = {};
      const unknownFields: Record<number, unknown> = {};
      while (reader.pos < reader.len) {
        const tag = reader.uint32();
        const fieldNo = tag >>> 3;
        const wireType = tag & 7;
        const entry = EVENT_FIELD_MAP[fieldNo];
        if (entry) {
          const [name, codec] = entry;
          if (wireType === 2) {
            const subLen = reader.uint32();
            m[name] = codec ? codec.decode(reader, subLen) : decodeGenericFields(reader, subLen);
          } else {
            unknownFields[fieldNo] = decodeGenericFields($Reader.create(uint8), uint8.length);
            reader.skipType(wireType);
          }
          m.event = name;
        } else {
          unknownFields[fieldNo] = rawWire?.[fieldNo] ?? { wireType };
          reader.skipType(wireType);
        }
      }

      if (!m.event) {
        m.event = Object.keys(unknownFields).length > 0 ? "unknown_wire" : "empty_frame";
        m[String(m.event)] =
          Object.keys(unknownFields).length > 0 ? unknownFields : { _rawWire: rawWire };
      } else if (Object.keys(unknownFields).length > 0) {
        m._extraUnknownFields = unknownFields;
      }
      return m;
    },
  },
};

export function toHex(uint8: Uint8Array): string {
  return Array.from(uint8)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join(" ");
}
