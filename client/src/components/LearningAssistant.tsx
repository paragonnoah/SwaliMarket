import { trpc } from "@/lib/trpc";
import { useEffect, useRef, useState } from "react";
import { Brain, Loader2, Sparkles } from "lucide-react";

const field = { width: "100%", padding: "11px 12px", borderRadius: 9, border: "1px solid rgba(255,255,255,.12)", background: "rgba(255,255,255,.05)", color: "white", outline: "none" } as const;
const card = { background: "rgba(255,255,255,.035)", border: "1px solid rgba(255,255,255,.08)", borderRadius: 14, padding: 18 } as const;

function Result({ data }: { data: any }) {
  if (!data) return null;
  return <div style={{ ...card, marginTop: 18 }}>
    <h3 style={{ margin: "0 0 8px", fontSize: 18 }}>{data.title || `Your level: ${data.cefrLevel}`}</h3>
    <p style={{ color: "rgba(255,255,255,.65)" }}>{data.summary || data.objective}</p>
    {data.strengths?.length > 0 && <><h4>Strengths</h4><ul>{data.strengths.map((x: string) => <li key={x}>{x}</li>)}</ul></>}
    {data.focusAreas?.length > 0 && <><h4>Focus areas</h4><ul>{data.focusAreas.map((x: string) => <li key={x}>{x}</li>)}</ul></>}
    {(data.fourWeekPlan || data.sections)?.map((x: any, i: number) => <div key={i} style={{ marginTop: 12, padding: 12, background: "rgba(99,102,241,.08)", borderRadius: 9 }}><strong>{x.focus ? `Week ${x.week}: ${x.focus}` : `${x.name} · ${x.minutes} min`}</strong><ul>{(x.activities || x.instructions).map((a: string) => <li key={a}>{a}</li>)}</ul></div>)}
    {data.practice?.length > 0 && <><h4>Personalized practice</h4>{data.practice.map((x: any) => <p key={x.title}><strong>{x.title} ({x.minutes} min):</strong> {x.instruction}</p>)}</>}
    {data.vocabulary?.length > 0 && <><h4>Vocabulary</h4>{data.vocabulary.map((x: any) => <p key={x.term}><strong>{x.term}:</strong> {x.meaning} — <em>{x.example}</em></p>)}</>}
    {data.exercises?.length > 0 && <><h4>Exercises</h4><ol>{data.exercises.map((x: any) => <li key={x.question}>{x.question}<div style={{ color: "rgba(255,255,255,.4)", fontSize: 12 }}>Answer guide: {x.answerGuide}</div></li>)}</ol></>}
  </div>;
}

export default function LearningAssistant({ role, defaultLanguage = "", sessions = [] }: { role: "learner" | "tutor"; defaultLanguage?: string; sessions?: any[] }) {
  const historyQ = trpc.learningAssistant.listMine.useQuery();
  const settingsQ = trpc.learningAssistant.settings.useQuery();
  const updateSettings = trpc.learningAssistant.updateSettings.useMutation({ onSuccess: () => settingsQ.refetch() });
  const deleteAIData = trpc.learningAssistant.deleteMyAIData.useMutation({ onSuccess: () => historyQ.refetch() });
  const placement = trpc.learningAssistant.createPlacement.useMutation({ onSuccess: () => historyQ.refetch() });
  const material = trpc.learningAssistant.createTeachingMaterial.useMutation({ onSuccess: () => historyQ.refetch() });
  const [language, setLanguage] = useState(defaultLanguage);
  const [level, setLevel] = useState("beginner");
  const [goal, setGoal] = useState("");
  const [topic, setTopic] = useState("");
  const [duration, setDuration] = useState(60);
  const [answers, setAnswers] = useState(["", "", ""]);
  const [result, setResult] = useState<any>(null);
  const [targetText, setTargetText] = useState("");
  const [transcript, setTranscript] = useState("");
  const [sessionId, setSessionId] = useState<number>(sessions[0]?.id || 0);
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [targetLanguage, setTargetLanguage] = useState("English");
  const [aiConsent, setAiConsent] = useState(false);
  const [privacyMode, setPrivacyMode] = useState(true);
  const [locale, setLocale] = useState("en");
  const [supportQuestion, setSupportQuestion] = useState("");
  const [copilotObjective, setCopilotObjective] = useState("");
  const [submission, setSubmission] = useState("");
  useEffect(() => { if (settingsQ.data) { setAiConsent(settingsQ.data.consent); setPrivacyMode(settingsQ.data.privacyMode); setLocale(settingsQ.data.locale); } }, [settingsQ.data]);
  const pronunciation = trpc.learningAssistant.pronunciationFeedback.useMutation();
  const pronunciationAudio = trpc.learningAssistant.pronunciationAudio.useMutation();
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);
  const [audioFile, setAudioFile] = useState<File | Blob | null>(null);
  const summary = trpc.learningAssistant.createSessionSummary.useMutation();
  const publish = trpc.learningAssistant.publishSessionSummary.useMutation();
  const profileTranslation = trpc.learningAssistant.translateProfile.useMutation();
  const dailyPractice = trpc.learningAssistant.dailyPractice.useMutation();
  const tutorMatch = trpc.learningAssistant.matchTutors.useMutation();
  const copilot = trpc.learningAssistant.sessionCopilot.useMutation();
  const support = trpc.learningAssistant.support.useMutation();
  const localize = trpc.learningAssistant.localize.useMutation();
  const homeworkQ = trpc.learningAssistant.homework.list.useQuery();
  const submitHomework = trpc.learningAssistant.homework.submit.useMutation({ onSuccess: () => homeworkQ.refetch() });
  const reviewHomework = trpc.learningAssistant.homework.review.useMutation({ onSuccess: () => homeworkQ.refetch() });
  const messagesQ = trpc.messaging.list.useQuery({ sessionId }, { enabled: sessionId > 0 });
  const sessionSummaryQ = trpc.learningAssistant.getSessionSummary.useQuery({ sessionId }, { enabled: sessionId > 0 && role === "learner" });
  const sendMessage = trpc.messaging.send.useMutation({ onSuccess: () => { setMessage(""); messagesQ.refetch(); } });
  const translateMessage = trpc.messaging.translate.useMutation({ onSuccess: () => messagesQ.refetch() });
  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { document.getElementById("pronunciation-file")?.click(); return; }
    try { const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); const preferred = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg"].find(x => MediaRecorder.isTypeSupported(x)); const recorder = new MediaRecorder(stream, preferred ? { mimeType: preferred } : undefined); chunksRef.current = []; recorder.ondataavailable = e => { if (e.data.size) chunksRef.current.push(e.data); }; recorder.onstop = () => { setAudioFile(new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" })); stream.getTracks().forEach(track => track.stop()); setRecording(false); }; recorderRef.current = recorder; recorder.start(); setRecording(true); } catch { alert("Microphone access was unavailable. Choose an audio recording from your device instead."); document.getElementById("pronunciation-file")?.click(); }
  };
  const analyzeAudio = async () => { if (!audioFile) return; if (audioFile.size > 8 * 1024 * 1024) { alert("Recording is too large. Please keep it below 8MB."); return; } const buffer = await audioFile.arrayBuffer(); let binary = ""; const bytes = new Uint8Array(buffer); for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...Array.from(bytes.subarray(i, i + 0x8000))); const output = await pronunciationAudio.mutateAsync({ language: language || defaultLanguage || "English", targetText, audioBase64: btoa(binary), mimeType: ((audioFile.type || "audio/webm").split(";")[0] as any) }); setTranscript(output.transcript); setResult(output); };
  const pending = placement.isPending || material.isPending;
  const error = placement.error?.message || material.error?.message;
  const prompts = [`Introduce yourself in ${language || "the language"}.`, "Describe what you did yesterday.", "Explain why you want to learn this language."];

  const generate = async (kind?: "lesson_plan" | "homework") => {
    if (role === "learner") setResult(await placement.mutateAsync({ language, selfLevel: level as any, goal, weeklyHours: Math.max(1, Math.round(duration / 15)), responses: prompts.map((prompt, i) => ({ prompt, answer: answers[i] })) }));
    else setResult(await material.mutateAsync({ kind: kind!, language, level, topic, objective: goal, durationMinutes: duration, learnerContext: "" }));
  };

  return <div>
    <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 18 }}><div style={{ padding: 10, borderRadius: 12, background: "rgba(139,92,246,.18)" }}><Brain /></div><div><h2 style={{ margin: 0 }}>AI Learning Assistant</h2><p style={{ margin: "3px 0", color: "rgba(255,255,255,.4)" }}>{role === "learner" ? "Assess your level and create a personal four-week plan." : "Create lesson plans and homework, then adapt them with your professional judgment."}</p></div></div>
    <div style={{ ...card, marginBottom: 18 }}><h3 style={{ marginTop: 0 }}>AI privacy & usage</h3><p style={{ color: "rgba(255,255,255,.6)" }}>AI is optional. Privacy mode removes common contact details before requests are sent. Today: {settingsQ.data?.usedToday || 0}/{settingsQ.data?.dailyLimit || 20} requests.</p><label><input type="checkbox" checked={aiConsent} onChange={e => setAiConsent(e.target.checked)} /> I consent to AI processing for requested learning features</label><label style={{ marginLeft: 18 }}><input type="checkbox" checked={privacyMode} onChange={e => setPrivacyMode(e.target.checked)} /> Privacy redaction</label><div style={{ display: "flex", gap: 8, marginTop: 10 }}><select value={locale} onChange={e => setLocale(e.target.value)}><option value="en">English</option><option value="sw">Kiswahili</option><option value="fr">Français</option><option value="es">Español</option><option value="de">Deutsch</option><option value="ar">العربية</option></select><button onClick={() => updateSettings.mutate({ consent: aiConsent, privacyMode, locale })}>Save AI settings</button><button onClick={() => confirm("Delete all your saved AI materials and usage history?") && deleteAIData.mutate()}>Delete my AI data</button></div></div>
    <div style={card}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 12 }}>
        <label>Language<input style={field} value={language} onChange={e => setLanguage(e.target.value)} placeholder="e.g. French" /></label>
        <label>Current level<select style={field} value={level} onChange={e => setLevel(e.target.value)}><option value="complete_beginner">Complete beginner</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>
        {role === "tutor" && <label>Topic<input style={field} value={topic} onChange={e => setTopic(e.target.value)} placeholder="Travel conversations" /></label>}
        <label>{role === "learner" ? "Minutes available per day" : "Duration (minutes)"}<input style={field} type="number" min={15} max={180} value={duration} onChange={e => setDuration(Number(e.target.value))} /></label>
      </div>
      <label style={{ display: "block", marginTop: 12 }}>{role === "learner" ? "Your learning goal" : "Lesson objective"}<textarea style={{ ...field, minHeight: 74 }} value={goal} onChange={e => setGoal(e.target.value)} /></label>
      {role === "learner" && prompts.map((prompt, i) => <label key={prompt} style={{ display: "block", marginTop: 12 }}>{prompt}<textarea style={{ ...field, minHeight: 65 }} value={answers[i]} onChange={e => setAnswers(old => old.map((x, j) => j === i ? e.target.value : x))} placeholder="Answer as well as you can. Beginners may answer in English." /></label>)}
      {error && <p style={{ color: "#f87171" }}>{error}</p>}
      <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
        <button disabled={pending || !language || !goal || (role === "tutor" && !topic)} onClick={() => generate(role === "tutor" ? "lesson_plan" : undefined)} style={{ padding: "11px 18px", border: 0, borderRadius: 9, background: "#6366f1", color: "white", fontWeight: 700, cursor: "pointer" }}>{pending ? <Loader2 className="animate-spin" size={16} /> : <><Sparkles size={15} style={{ verticalAlign: "middle", marginRight: 6 }} />{role === "learner" ? "Assess Me" : "Create Lesson Plan"}</>}</button>
        {role === "tutor" && <button disabled={pending || !language || !goal || !topic} onClick={() => generate("homework")} style={{ padding: "11px 18px", borderRadius: 9, background: "transparent", border: "1px solid #6366f1", color: "#a5b4fc", fontWeight: 700 }}>Create Homework</button>}
      </div>
    </div>
    <Result data={result} />
    <div style={{ ...card, marginTop: 18 }}><h3>Personal AI tools</h3><div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button onClick={async () => setResult(await dailyPractice.mutateAsync({ language: language || defaultLanguage || "English", minutes: Math.min(60, Math.max(5, duration)) }))}>Create today’s adaptive practice</button>{role === "learner" && <button disabled={!goal} onClick={async () => setResult(await tutorMatch.mutateAsync({ language: language || defaultLanguage || "English", goal, availability: "Flexible" }))}>Find my best tutors</button>}<button disabled={!sessionId || !copilotObjective} onClick={async () => setResult(await copilot.mutateAsync({ sessionId, objective: copilotObjective }))}>Open session copilot</button></div><input style={{ ...field, marginTop: 9 }} value={copilotObjective} onChange={e => setCopilotObjective(e.target.value)} placeholder="Session objective for copilot" /></div>
    <div style={{ ...card, marginTop: 18 }}><h3>Pronunciation feedback</h3><input style={field} value={targetText} onChange={e => setTargetText(e.target.value)} placeholder="Sentence you want to pronounce" /><textarea style={{ ...field, minHeight: 65, marginTop: 8 }} value={transcript} onChange={e => setTranscript(e.target.value)} placeholder="The audio transcript appears here after analysis, or type it manually" /><input id="pronunciation-file" type="file" accept="audio/*" capture="user" style={{ display: "none" }} onChange={e => setAudioFile(e.target.files?.[0] || null)} /><div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}><button onClick={() => recording ? recorderRef.current?.stop() : startRecording()}>{recording ? "Stop recording" : "Record pronunciation"}</button><button onClick={() => document.getElementById("pronunciation-file")?.click()}>Choose audio</button><button style={{ padding: "9px 14px", borderRadius: 8, border: 0, background: "#8b5cf6", color: "white" }} disabled={!targetText || !audioFile || pronunciationAudio.isPending} onClick={analyzeAudio}>{pronunciationAudio.isPending ? "Analyzing audio…" : "Analyze recording"}</button>{transcript && <button disabled={!targetText || pronunciation.isPending} onClick={async () => setResult(await pronunciation.mutateAsync({ language: language || defaultLanguage || "English", targetText, transcript }))}>Analyze typed transcript</button>}</div>{audioFile && <p style={{ color: "rgba(255,255,255,.55)", fontSize: 12 }}>Audio ready · {(audioFile.size / 1024).toFixed(0)} KB</p>}{pronunciationAudio.error && <p style={{ color: "#f87171" }}>{pronunciationAudio.error.message}</p>}</div>
    {role === "tutor" && <div style={{ ...card, marginTop: 18 }}><h3>Profile translation</h3><div style={{ display: "flex", gap: 8 }}><input style={field} value={targetLanguage} onChange={e => setTargetLanguage(e.target.value)} /><button style={{ padding: "9px 14px", borderRadius: 8, border: 0 }} onClick={async () => setResult(await profileTranslation.mutateAsync({ targetLanguage }))}>Translate</button></div></div>}
    {role === "tutor" && <div style={{ ...card, marginTop: 18 }}><h3>Post-session summary</h3><select style={field} value={sessionId} onChange={e => setSessionId(Number(e.target.value))}><option value={0}>Select completed session</option>{sessions.filter(s => s.status === "completed").map(s => <option key={s.id} value={s.id}>Session #{s.id}</option>)}</select><textarea style={{ ...field, minHeight: 90, marginTop: 8 }} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Tutor notes, vocabulary, corrections and learner progress" /><div style={{ display: "flex", gap: 8, marginTop: 8 }}><button onClick={async () => setResult(await summary.mutateAsync({ sessionId, notes, language: language || "English" }))}>Generate draft</button><button onClick={() => publish.mutate({ sessionId })}>Approve & publish</button></div></div>}
    <div style={{ ...card, marginTop: 18 }}><h3>Private translated messaging</h3><select style={field} value={sessionId} onChange={e => setSessionId(Number(e.target.value))}><option value={0}>Select a session</option>{sessions.map(s => <option key={s.id} value={s.id}>Session #{s.id}</option>)}</select><div style={{ maxHeight: 220, overflow: "auto", margin: "10px 0" }}>{messagesQ.data?.map((m: any) => <div key={m.id} style={{ padding: 9, marginBottom: 6, background: "rgba(255,255,255,.04)", borderRadius: 8 }}><div>{m.message}</div>{m.translation && <div style={{ color: "#a5b4fc", marginTop: 4 }}>{m.translation}</div>}<button onClick={() => translateMessage.mutate({ messageId: m.id, targetLanguage })} style={{ fontSize: 11 }}>Translate to {targetLanguage}</button></div>)}</div><div style={{ display: "flex", gap: 8 }}><input style={field} value={message} onChange={e => setMessage(e.target.value)} placeholder="Write a private message" /><button disabled={!sessionId || !message} onClick={() => sendMessage.mutate({ sessionId, message })}>Send</button></div></div>
    {role === "learner" && sessionSummaryQ.data && <div style={{ ...card, marginTop: 18 }}><h3>Published session summary</h3><Result data={sessionSummaryQ.data.summary} /></div>}
    <div style={{ ...card, marginTop: 18 }}><h3>Homework</h3>{homeworkQ.data?.length === 0 && <p>No homework yet.</p>}{homeworkQ.data?.map((item: any) => <div key={item.id} style={{ padding: 10, borderBottom: "1px solid rgba(255,255,255,.08)" }}><strong>{item.title}</strong> · {item.status}<Result data={item.instructions} />{role === "learner" && item.status === "assigned" && <><textarea style={{ ...field, minHeight: 70 }} value={submission} onChange={e => setSubmission(e.target.value)} placeholder="Your homework submission" /><button disabled={!submission} onClick={() => submitHomework.mutate({ id: item.id, submission })}>Submit homework</button></>}{role === "tutor" && item.status === "submitted" && <button onClick={async () => setResult(await reviewHomework.mutateAsync({ id: item.id }))}>Draft AI feedback</button>}{item.feedback && <Result data={item.feedback} />}</div>)}</div>
    <div style={{ ...card, marginTop: 18 }}><h3>AI support & localization</h3><textarea style={{ ...field, minHeight: 65 }} value={supportQuestion} onChange={e => setSupportQuestion(e.target.value)} placeholder="Ask how to use LinguaMarket" /><div style={{ display: "flex", gap: 8, marginTop: 8 }}><button disabled={!supportQuestion} onClick={async () => setResult(await support.mutateAsync({ question: supportQuestion, locale }))}>Ask support</button><button onClick={async () => setResult(await localize.mutateAsync({ locale, texts: ["AI Learning Assistant", "Create today’s adaptive practice", "Homework", "Ask support"] }))}>Preview interface translation</button></div></div>
    {(historyQ.data?.length || 0) > 0 && <div style={{ marginTop: 24 }}><h3>Saved AI materials</h3><div style={{ display: "grid", gap: 10 }}>{historyQ.data?.map((item: any) => <button key={item.id} onClick={() => setResult(item.output)} style={{ ...card, color: "white", textAlign: "left", cursor: "pointer" }}><strong>{item.title}</strong><div style={{ color: "rgba(255,255,255,.4)", fontSize: 12 }}>{item.language} · {String(item.artifactType).replaceAll("_", " ")} · {new Date(item.createdAt).toLocaleDateString()}</div></button>)}</div></div>}
    <p style={{ marginTop: 18, color: "rgba(255,255,255,.3)", fontSize: 11 }}>AI results are guidance, not a formal language certification. Tutors should review generated teaching material before use.</p>
  </div>;
}
