import { useEffect, useRef, useState } from 'react';
import { socket } from '../../socket/socket.js';
import { SOCKET_EVENTS } from '../../constants/socketEvents.js';
import { getTripMessages } from '../../services/chatService.js';

export default function DriverChatPanel({ tripId }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    if (!tripId) return;
    getTripMessages(tripId).then((res) => setMessages(res.data.messages || []));
  }, [tripId]);

  useEffect(() => {
    if (tripId) {
      socket.emit(SOCKET_EVENTS.JOIN_TRIP_ROOM, { tripId });
    }
  }, [tripId]);

  useEffect(() => {
    const onMessage = (payload) => setMessages((prev) => [...prev, payload]);
    socket.on(SOCKET_EVENTS.NEW_MESSAGE, onMessage);
    return () => socket.off(SOCKET_EVENTS.NEW_MESSAGE, onMessage);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = () => {
    if (!tripId || !input.trim()) return;
    socket.emit(SOCKET_EVENTS.SEND_MESSAGE, { tripId, message: input.trim() });
    setInput('');
  };

  if (!tripId) return null;

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-sm mt-4">
      <div className="border-b border-slate-200 p-3">
        <div className="text-sm font-semibold text-slate-900">💬 Chat with Patient</div>
      </div>
      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar" style={{ minHeight: '200px', maxHeight: '300px' }}>
        <div className="space-y-4">
          {messages.map((m, idx) => {
            const isMe = m.senderRole === 'driver';
            return (
              <div key={`${m._id || idx}`} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <div 
                  className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${
                    isMe 
                      ? 'bg-blue-600 text-white rounded-br-none' 
                      : 'bg-slate-100 text-slate-800 rounded-bl-none border border-slate-200'
                  }`}
                >
                  {!isMe && <div className="mb-1 text-xs font-semibold text-slate-500">
                    {m.senderRole === 'patient' ? 'Patient' : (m.senderRole === 'cfr_responder' ? 'CFR Responder' : m.senderName)}
                  </div>}
                  <div>{m.message}</div>
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>
      </div>
      <div className="border-t border-slate-200 p-2">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
            className="flex-1 rounded-full border border-slate-300 bg-slate-50 px-4 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            placeholder="Message patient..."
          />
          <button 
            type="button" 
            onClick={sendMessage} 
            className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-white hover:bg-blue-700 focus:outline-none"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 ml-1">
              <path d="M3.478 2.404a.75.75 0 00-.926.941l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.404z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
