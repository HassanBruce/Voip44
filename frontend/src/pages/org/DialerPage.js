import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Phone, PhoneOff, PhoneIncoming, Mic, MicOff, Volume2, VolumeX, Delete, Settings } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';

// SIP.js dynamic import to avoid build issues
let SIPLib = null;

const KEYPAD = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['*', '0', '#'],
];

const CallStatus = {
  IDLE: 'idle',
  REGISTERING: 'registering',
  REGISTERED: 'registered',
  CALLING: 'calling',
  RINGING: 'ringing',
  IN_CALL: 'in_call',
  FAILED: 'failed',
};

export default function DialerPage() {
  const { user } = useAuth();
  const [number, setNumber] = useState('');
  const [callStatus, setCallStatus] = useState(CallStatus.IDLE);
  const [callTimer, setCallTimer] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speakerOff, setSpeakerOff] = useState(false);
  const [sipReady, setSipReady] = useState(false);
  const [sipError, setSipError] = useState('');
  const [incomingCall, setIncomingCall] = useState(null);
  const [showSipConfig, setShowSipConfig] = useState(false);
  const [sipConfig, setSipConfig] = useState({
    server: localStorage.getItem('sip_server') || '',
    port: localStorage.getItem('sip_port') || '8089',
    wsPort: localStorage.getItem('sip_ws_port') || '8089',
  });

  const userAgentRef = useRef(null);
  const sessionRef = useRef(null);
  const timerRef = useRef(null);
  const audioRef = useRef(null);
  const ringRef = useRef(null);

  const ext = user?.extension;

  const startTimer = () => {
    setCallTimer(0);
    timerRef.current = setInterval(() => setCallTimer((t) => t + 1), 1000);
  };

  const stopTimer = () => {
    clearInterval(timerRef.current);
  };

  const formatTimer = (s) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  const registerSIP = useCallback(async () => {
    if (!ext) return;
    const server = sipConfig.server || localStorage.getItem('sip_server');
    if (!server) {
      setSipError('Please configure your SIP server address first');
      return;
    }

    try {
      const sip = await import('sip.js');
      SIPLib = sip;

      const wsServer = `wss://${server}:${sipConfig.wsPort}/ws`;
      const uri = SIPLib.UserAgent.makeURI(`sip:${ext.sipUsername}@${server}`);

      const ua = new SIPLib.UserAgent({
        uri,
        transportOptions: { server: wsServer },
        authorizationUsername: ext.sipUsername,
        authorizationPassword: ext.sipPassword,
        logLevel: 'error',
        sessionDescriptionHandlerFactoryOptions: {
          constraints: { audio: true, video: false },
        },
      });

      ua.delegate = {
        onInvite: (invitation) => {
          setIncomingCall(invitation);
          setCallStatus(CallStatus.RINGING);
          if (ringRef.current) ringRef.current.play().catch(() => {});
        },
      };

      const registerer = new SIPLib.Registerer(ua);
      setCallStatus(CallStatus.REGISTERING);

      await ua.start();
      await registerer.register();

      userAgentRef.current = ua;
      setCallStatus(CallStatus.REGISTERED);
      setSipReady(true);
      setSipError('');
      toast.success('SIP registered successfully');
    } catch (err) {
      console.error('SIP registration error:', err);
      setSipError(`Registration failed: ${err.message}`);
      setCallStatus(CallStatus.FAILED);
    }
  }, [ext, sipConfig]);

  useEffect(() => {
    return () => {
      stopTimer();
      if (userAgentRef.current) {
        userAgentRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const handleKeypad = (key) => {
    if (callStatus === CallStatus.IN_CALL && sessionRef.current) {
      sessionRef.current.sendDtmf(key);
    }
    setNumber((prev) => prev + key);
  };

  const makeCall = async () => {
    if (!number.trim()) return toast.error('Enter a number to dial');
    if (!sipReady || !userAgentRef.current) return toast.error('SIP not registered. Click Register first.');

    try {
      const target = SIPLib.UserAgent.makeURI(`sip:${number}@${sipConfig.server}`);
      const inviter = new SIPLib.Inviter(userAgentRef.current, target, {
        sessionDescriptionHandlerOptions: { constraints: { audio: true, video: false } },
      });

      inviter.stateChange.addListener((state) => {
        if (state === 'Establishing') { setCallStatus(CallStatus.CALLING); }
        if (state === 'Established') {
          setCallStatus(CallStatus.IN_CALL);
          startTimer();
          attachAudio(inviter);
        }
        if (state === 'Terminated') {
          setCallStatus(CallStatus.REGISTERED);
          stopTimer();
          cleanupAudio();
        }
      });

      await inviter.invite();
      sessionRef.current = inviter;
      setCallStatus(CallStatus.CALLING);
    } catch (err) {
      toast.error('Call failed: ' + err.message);
    }
  };

  const answerCall = async () => {
    if (!incomingCall) return;
    if (ringRef.current) ringRef.current.pause();
    try {
      await incomingCall.accept({
        sessionDescriptionHandlerOptions: { constraints: { audio: true, video: false } },
      });
      incomingCall.stateChange.addListener((state) => {
        if (state === 'Established') { setCallStatus(CallStatus.IN_CALL); startTimer(); attachAudio(incomingCall); }
        if (state === 'Terminated') { setCallStatus(CallStatus.REGISTERED); stopTimer(); cleanupAudio(); }
      });
      sessionRef.current = incomingCall;
      setIncomingCall(null);
      setCallStatus(CallStatus.IN_CALL);
    } catch (err) {
      toast.error('Failed to answer: ' + err.message);
    }
  };

  const rejectCall = async () => {
    if (!incomingCall) return;
    if (ringRef.current) ringRef.current.pause();
    await incomingCall.reject();
    setIncomingCall(null);
    setCallStatus(CallStatus.REGISTERED);
  };

  const hangup = () => {
    if (sessionRef.current) {
      try {
        if (callStatus === CallStatus.CALLING) sessionRef.current.cancel();
        else sessionRef.current.bye();
      } catch (err) {}
      sessionRef.current = null;
    }
    setCallStatus(sipReady ? CallStatus.REGISTERED : CallStatus.IDLE);
    stopTimer();
    cleanupAudio();
  };

  const attachAudio = (session) => {
    const pc = session.sessionDescriptionHandler?.peerConnection;
    if (!pc) return;
    const remoteStream = new MediaStream();
    pc.getReceivers().forEach((rcv) => { if (rcv.track) remoteStream.addTrack(rcv.track); });
    if (audioRef.current) {
      audioRef.current.srcObject = remoteStream;
      audioRef.current.play().catch(() => {});
    }
  };

  const cleanupAudio = () => {
    if (audioRef.current) { audioRef.current.srcObject = null; }
  };

  const toggleMute = () => {
    const session = sessionRef.current;
    if (!session) return;
    const pc = session.sessionDescriptionHandler?.peerConnection;
    if (!pc) return;
    pc.getSenders().forEach((s) => { if (s.track?.kind === 'audio') s.track.enabled = muted; });
    setMuted(!muted);
  };

  const saveSipConfig = () => {
    localStorage.setItem('sip_server', sipConfig.server);
    localStorage.setItem('sip_port', sipConfig.port);
    localStorage.setItem('sip_ws_port', sipConfig.wsPort);
    setShowSipConfig(false);
    toast.success('SIP settings saved');
  };

  const statusLabel = {
    [CallStatus.IDLE]: 'Not Registered',
    [CallStatus.REGISTERING]: 'Registering...',
    [CallStatus.REGISTERED]: 'Ready',
    [CallStatus.CALLING]: `Calling ${number}...`,
    [CallStatus.RINGING]: 'Incoming Call',
    [CallStatus.IN_CALL]: `In Call · ${formatTimer(callTimer)}`,
    [CallStatus.FAILED]: 'Registration Failed',
  };

  const statusColor = {
    [CallStatus.IDLE]: 'text-slate-400',
    [CallStatus.REGISTERING]: 'text-amber-500',
    [CallStatus.REGISTERED]: 'text-green-500',
    [CallStatus.CALLING]: 'text-blue-500',
    [CallStatus.RINGING]: 'text-amber-500',
    [CallStatus.IN_CALL]: 'text-green-600',
    [CallStatus.FAILED]: 'text-red-500',
  };

  const isInCall = [CallStatus.CALLING, CallStatus.IN_CALL].includes(callStatus);

  if (!ext) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Phone size={48} className="text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-medium">No Extension Assigned</p>
          <p className="text-slate-400 text-sm mt-1">Ask your administrator to assign a SIP extension to your account.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Web Dialer</h1>
          <p className="text-sm text-slate-500 mt-0.5">Extension <span className="font-mono font-bold text-primary-600">{ext.number}</span></p>
        </div>
        <button onClick={() => setShowSipConfig(!showSipConfig)} className="btn-secondary flex items-center gap-2 text-xs">
          <Settings size={14} /> SIP Settings
        </button>
      </div>

      {showSipConfig && (
        <div className="card">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">SIP Server Configuration</h3>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs text-slate-500 mb-1">SIP Server IP/Domain</label>
              <input className="input" placeholder="e.g. 192.168.1.100" value={sipConfig.server} onChange={(e) => setSipConfig({ ...sipConfig, server: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">WebSocket Port</label>
              <input className="input" placeholder="8089" value={sipConfig.wsPort} onChange={(e) => setSipConfig({ ...sipConfig, wsPort: e.target.value })} />
            </div>
          </div>
          <p className="text-xs text-slate-400 mt-2">Asterisk must have WebSocket (WSS) enabled on port {sipConfig.wsPort}. See asterisk-config/http.conf</p>
          <div className="flex gap-2 mt-3">
            <button onClick={saveSipConfig} className="btn-primary text-xs">Save Settings</button>
            <button onClick={() => setShowSipConfig(false)} className="btn-secondary text-xs">Cancel</button>
          </div>
        </div>
      )}

      {sipError && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
          {sipError}
        </div>
      )}

      {/* Incoming call notification */}
      {callStatus === CallStatus.RINGING && incomingCall && (
        <div className="bg-green-50 border-2 border-green-400 rounded-2xl p-5 flex items-center justify-between animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
              <PhoneIncoming className="text-green-600" size={24} />
            </div>
            <div>
              <p className="font-semibold text-green-900">Incoming Call</p>
              <p className="text-sm text-green-700">{incomingCall.remoteIdentity?.uri?.user || 'Unknown'}</p>
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={rejectCall} className="btn-danger flex items-center gap-2">
              <PhoneOff size={16} /> Reject
            </button>
            <button onClick={answerCall} className="btn-primary bg-green-600 hover:bg-green-700 flex items-center gap-2">
              <Phone size={16} /> Answer
            </button>
          </div>
        </div>
      )}

      <div className="flex justify-center">
        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 w-full max-w-sm p-6">
          {/* Status */}
          <div className="text-center mb-4">
            <div className={`text-sm font-medium ${statusColor[callStatus]}`}>
              {statusLabel[callStatus]}
            </div>
          </div>

          {/* Display */}
          <div className="bg-slate-900 rounded-xl px-4 py-3 mb-4 min-h-[52px] flex items-center justify-between">
            <span className="text-white font-mono text-xl tracking-widest">{number || <span className="text-slate-500">Enter number</span>}</span>
            {number && (
              <button onClick={() => setNumber((n) => n.slice(0, -1))} className="text-slate-400 hover:text-white">
                <Delete size={18} />
              </button>
            )}
          </div>

          {/* Keypad */}
          <div className="grid grid-cols-3 gap-2 mb-4">
            {KEYPAD.flat().map((key) => (
              <button
                key={key}
                onClick={() => handleKeypad(key)}
                className="h-12 rounded-xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 font-semibold text-slate-800 text-lg transition-colors"
              >
                {key}
              </button>
            ))}
          </div>

          {/* Call controls */}
          <div className="space-y-3">
            {!isInCall ? (
              <button
                onClick={sipReady ? makeCall : registerSIP}
                disabled={callStatus === CallStatus.REGISTERING}
                className={`w-full h-14 rounded-xl font-semibold text-white flex items-center justify-center gap-2 transition-colors
                  ${sipReady ? 'bg-green-500 hover:bg-green-600' : 'bg-primary-600 hover:bg-primary-700'}`}
              >
                <Phone size={22} />
                {callStatus === CallStatus.REGISTERING ? 'Registering...'
                  : callStatus === CallStatus.REGISTERED ? `Call ${number || '...'}`
                  : 'Register SIP'}
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={toggleMute}
                  className={`flex-1 h-12 rounded-xl flex items-center justify-center gap-2 font-medium text-sm transition-colors
                    ${muted ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
                >
                  {muted ? <><MicOff size={18} /> Unmute</> : <><Mic size={18} /> Mute</>}
                </button>
                <button
                  onClick={hangup}
                  className="flex-1 h-12 rounded-xl bg-red-500 hover:bg-red-600 text-white flex items-center justify-center gap-2 font-medium text-sm"
                >
                  <PhoneOff size={18} /> Hang Up
                </button>
              </div>
            )}
          </div>

          {/* Register/Unregister when not in call */}
          {!sipReady && callStatus !== CallStatus.REGISTERING && (
            <p className="text-center text-xs text-slate-400 mt-3">Click the button above to connect to your SIP server</p>
          )}
        </div>
      </div>

      <audio ref={audioRef} autoPlay />
      <audio ref={ringRef} loop>
        <source src="data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=" />
      </audio>
    </div>
  );
}
