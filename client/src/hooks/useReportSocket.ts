import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { SERVER_ORIGIN } from '../api';
import type { Report } from '../types/cleanmap';

export type SocketStatus = 'connected' | 'offline';

interface UseReportSocketOptions {
  enabled: boolean;
  token: string | null;
  onEvent: () => void;
}

export const useReportSocket = ({ enabled, token, onEvent }: UseReportSocketOptions) => {
  const [status, setStatus] = useState<SocketStatus>('offline');
  const [toast, setToast] = useState<string | null>(null);
  const onEventRef = useRef(onEvent);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (!enabled || !token) {
      setStatus('offline');
      return undefined;
    }

    const showToast = (message: string) => {
      setToast(message);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setToast(null), 5000);
    };

    const socket: Socket = io(SERVER_ORIGIN, {
      withCredentials: true,
      auth: { token },
    });

    socket.on('connect', () => setStatus('connected'));
    socket.on('disconnect', () => setStatus('offline'));
    socket.on('connect_error', () => setStatus('offline'));

    socket.on('report:created', (report: Report) => {
      showToast('New ' + report.garbageType + ' report added');
      onEventRef.current();
    });

    socket.on('report:updated', (report: Report) => {
      showToast('Report status updated to ' + report.status.replace('_', ' '));
      onEventRef.current();
    });

    socket.on('report:deleted', () => {
      showToast('A report was removed');
      onEventRef.current();
    });

    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      socket.disconnect();
      setStatus('offline');
    };
  }, [enabled, token]);

  return {
    status,
    toast,
    clearToast: () => setToast(null),
  };
};