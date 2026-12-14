const API_KEY = process.env.DAILY_API_KEY || "";
const DOMAIN  = process.env.DAILY_DOMAIN  || "linguamarket";
const BASE    = "https://api.daily.co/v1";

async function dailyFetch(path: string, method = "GET", body?: object) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${API_KEY}` },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Daily.co API error ${res.status}: ${err}`);
  }
  return res.json();
}

export async function createRoom(sessionId: number, startTime: Date | null, durationMinutes: number) {
  const name = `lm-session-${sessionId}`;
  // Room expires 30 min after session ends (or 4 hours from now if no start time)
  const base = startTime ? new Date(startTime).getTime() : Date.now();
  const expSeconds = Math.floor((base + (durationMinutes + 30) * 60 * 1000) / 1000);

  const room = await dailyFetch("/rooms", "POST", {
    name,
    privacy: "private",
    properties: {
      exp: expSeconds,
      max_participants: 2,
      enable_chat: false,         // no text chat — prevents contact sharing
      enable_screenshare: false,  // no screen sharing
      enable_knocking: false,
      start_video_off: false,
      start_audio_off: false,
      autojoin: true,
    },
  });

  return {
    roomName: room.name as string,
    roomUrl: `https://${DOMAIN}.daily.co/${name}`,
  };
}

export async function getMeetingToken(
  roomName: string,
  userName: string,
  isOwner: boolean,
  durationMinutes: number,
  startTime: Date | null,
) {
  const base = startTime ? new Date(startTime).getTime() : Date.now();
  const expSeconds = Math.floor((base + (durationMinutes + 30) * 60 * 1000) / 1000);

  const result = await dailyFetch("/meeting-tokens", "POST", {
    properties: {
      room_name: roomName,
      user_name: userName,
      is_owner: isOwner,
      exp: expSeconds,
      enable_recording: false,
    },
  });

  return result.token as string;
}

export async function deleteRoom(roomName: string) {
  try {
    await dailyFetch(`/rooms/${roomName}`, "DELETE");
  } catch {
    // ignore if already deleted
  }
}
