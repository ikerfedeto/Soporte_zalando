/**
 * Zalando Size Exchange Automator
 * Frontend principal – React + Vite + TypeScript
 *
 * Funcionalidades:
 *  - Chatbot AI (Claude / Anthropic) para solicitudes de cambio de talla
 *  - Panel de estado del pedido en tiempo real
 *  - Historial de solicitudes de cambio
 *  - Vista de inventario
 *  - Logs del sistema
 *  - Gestión de excepciones EX01..EX05
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Bot, User, Send, RefreshCcw, Package, CheckCircle2, XCircle,
  Clock, AlertTriangle, ChevronRight, Search, Layers, History,
  Activity, Terminal, BarChart3, ArrowRight, Tag, Truck, Download,
  ExternalLink, X, Headphones, Info, Zap, ShoppingBag, AlertCircle,
  LifeBuoy, Mail, Phone, MessageCircle, BookOpen, FileText, Video,
  Settings, HelpCircle, Star, TrendingUp, Filter, Eye
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────
interface ChatMessage {
  id: string;
  role: 'user' | 'bot';
  content: string;
  timestamp: Date;
  isProcessing?: boolean;
}

interface InventoryItem {
  id: string;
  name: string;
  color: string;
  category: string;
  brand: string;
  price: number;
  sizes: Record<string, number>;
}

interface OrderItem {
  productId: string;
  size: string;
  quantity: number;
  price: number;
}

interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  items: OrderItem[];
  orderDate: string;
  deliveryDate: string;
  status: 'ENTREGADO' | 'EN_TRANSITO' | 'CANCELADO';
  total: number;
}

interface ChangeStep {
  name: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  completedAt?: string;
}

interface ChangeRequest {
  id: string;
  orderId: string;
  productId: string;
  oldSize: string;
  newSize: string;
  reason: string;
  status: 'PROCESANDO' | 'COMPLETADO' | 'FALLIDO' | 'CANCELADO';
  createdAt: string;
  updatedAt: string;
  steps: ChangeStep[];
  returnLabel?: string;
  newOrderId?: string;
  errorMessage?: string;
}

interface SystemLog {
  timestamp: string;
  message: string;
  type: 'INFO' | 'ERROR' | 'WARN' | 'SUCCESS';
}

interface Analytics {
  totalRequests: number;
  completedRequests: number;
  failedRequests: number;
  processingRequests: number;
  successRate: string;
  requestsByReason: Record<string, number>;
  requestsByCategory: Record<string, number>;
  totalOrders: number;
  totalProducts: number;
}

type ActiveView = 'chat' | 'status' | 'history' | 'inventory' | 'analytics' | 'logs';

// ─────────────────────────────────────────────────────────────
// SYSTEM PROMPT FOR ZARA
// ─────────────────────────────────────────────────────────────
const ZARA_SYSTEM_PROMPT = `Eres ZARA, el asistente especializado de Zalando para gestión de cambios de talla.

PERSONALIDAD:
- Amable, eficiente y profesional
- Responde siempre en español
- Usa emojis con moderación para hacer la conversación más amena

FLUJO PRINCIPAL:
1. Detecta si el usuario quiere un cambio de talla
2. Solicita ID del pedido si no lo has recibido (formato: ORD-XXX)
3. Solicita nombre del producto o ID si hay varios productos en el pedido
4. Solicita la nueva talla deseada
5. Cuando tengas los 3 datos, responde con el JSON especial

DATOS DISPONIBLES:
- Pedidos: ORD-123 (Camiseta talla L), ORD-789 (Adidas 42 + Nike 43)
  * Nota: ORD-456 está fuera del plazo de 30 días
- Productos: prod_1 (Camiseta Negro, tallas XS/S/M/L/XL), prod_2 (Levi's 501, tallas 28-36), prod_3 (Adidas Stan Smith, tallas 38-44), prod_4 (Nike Air Max 90, tallas 40-44), prod_5 (Chaqueta North Face, tallas S-XL)
- Para ORD-123 la camiseta prod_1 talla L no tiene stock en L (tiene en XS/S/M/XL/XXL)
- Para ORD-789: prod_3 talla 42 no tiene stock en 42, sí en otras; prod_4 talla 43 no tiene stock en 44 pero sí en las demás

EXCEPCIONES (explica si ocurren):
- EX01: Talla no especificada → pide la talla
- EX02: Pedido > 30 días → lo siento, fuera de plazo
- EX03: Producto no encontrado en el pedido
- EX04: Sin stock en la talla → sugiere otra talla disponible
- EX05: Ya hay un cambio activo → notifica

CUANDO TENGAS TODOS LOS DATOS NECESARIOS:
Incluye al final de tu respuesta amable este JSON (sin markdown, en una sola línea):
{"action":"PROCESS_CHANGE","orderId":"ORD-XXX","productId":"prod_X","newSize":"X"}

NO incluyas el JSON si faltan datos.
NO inventes datos del usuario.`;

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────
const uid = () => Math.random().toString(36).substr(2, 9);

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

// ─────────────────────────────────────────────────────────────
// STATUS HELPERS
// ─────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: ChangeRequest['status'] }) {
  const map: Record<ChangeRequest['status'], { cls: string; label: string }> = {
    PROCESANDO: { cls: 'badge-processing', label: 'Procesando' },
    COMPLETADO: { cls: 'badge-success',    label: 'Completado' },
    FALLIDO:    { cls: 'badge-error',      label: 'Fallido' },
    CANCELADO:  { cls: 'badge-neutral',    label: 'Cancelado' },
  };
  const { cls, label } = map[status];
  return <span className={`badge ${cls}`}>{label}</span>;
}

function OrderStatusBadge({ status }: { status: Order['status'] }) {
  const map: Record<Order['status'], { cls: string; label: string }> = {
    ENTREGADO:   { cls: 'badge-success', label: 'Entregado' },
    EN_TRANSITO: { cls: 'badge-info',    label: 'En tránsito' },
    CANCELADO:   { cls: 'badge-error',   label: 'Cancelado' },
  };
  const { cls, label } = map[status];
  return <span className={`badge ${cls}`}>{label}</span>;
}

function LogBadge({ type }: { type: SystemLog['type'] }) {
  const map = {
    INFO:    { cls: 'badge-neutral', label: 'INFO' },
    SUCCESS: { cls: 'badge-success', label: 'OK' },
    WARN:    { cls: 'badge-warning', label: 'WARN' },
    ERROR:   { cls: 'badge-error',   label: 'ERR' },
  };
  const { cls, label } = map[type];
  return <span className={`badge ${cls}`}>{label}</span>;
}

// ─────────────────────────────────────────────────────────────
// SIDEBAR NAV ITEMS
// ─────────────────────────────────────────────────────────────
const NAV_ITEMS: { id: ActiveView; icon: React.ElementType; label: string; desc: string }[] = [
  { id: 'chat',      icon: Bot,       label: 'Asistente IA', desc: 'Chatbot de cambios' },
  { id: 'status',    icon: Activity,  label: 'Estado',       desc: 'Seguimiento en vivo' },
  { id: 'history',   icon: History,   label: 'Historial',    desc: 'Solicitudes previas' },
  { id: 'inventory', icon: Layers,    label: 'Inventario',   desc: 'Stock de productos' },
  { id: 'analytics', icon: BarChart3, label: 'Analíticas',   desc: 'Métricas del sistema' },
  { id: 'logs',      icon: Terminal,  label: 'Logs',         desc: 'Registros del sistema' },
];

// ─────────────────────────────────────────────────────────────
// MAIN APP
// ─────────────────────────────────────────────────────────────
export default function App() {
  // ── Chat State ──────────────────────────────────────────
  const [messages, setMessages] = useState<ChatMessage[]>([{
    id: uid(),
    role: 'bot',
    content: '¡Hola! Soy el asistente de Zalando 🛍️\n\nPuedo ayudarte a gestionar el **cambio de talla** de cualquier pedido de forma automática.\n\nPara empezar, cuéntame: ¿qué pedido quieres cambiar? (ej: "Quiero cambiar la talla del pedido ORD-123")',
    timestamp: new Date(),
  }]);
  const [chatInput, setChatInput] = useState('');
  const [isTyping,  setIsTyping]  = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // ── Data State ────────────────────────────────────────────
  const [inventory,      setInventory]      = useState<InventoryItem[]>([]);
  const [orders,         setOrders]         = useState<Order[]>([]);
  const [changeRequests, setChangeRequests] = useState<ChangeRequest[]>([]);
  const [logs,           setLogs]           = useState<SystemLog[]>([]);
  const [analytics,      setAnalytics]      = useState<Analytics | null>(null);
  const [activeRequest,  setActiveRequest]  = useState<ChangeRequest | null>(null);

  // ── UI State ──────────────────────────────────────────────
  const [activeView,       setActiveView]       = useState<ActiveView>('chat');
  const [orderSearch,      setOrderSearch]      = useState('');
  const [inventorySearch,  setInventorySearch]  = useState('');
  const [logFilter,        setLogFilter]        = useState<SystemLog['type'] | 'ALL'>('ALL');
  const [showHelpModal,    setShowHelpModal]    = useState(false);
  const [helpCategory,     setHelpCategory]     = useState<string | null>(null);
  const [selectedRequest,  setSelectedRequest]  = useState<ChangeRequest | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);

  // ── Data Fetching ─────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    try {
      const [invRes, ordersRes, reqRes, logsRes, analyticsRes] = await Promise.all([
        fetch('/api/inventory'),
        fetch('/api/orders'),
        fetch('/api/requests'),
        fetch('/api/logs'),
        fetch('/api/analytics'),
      ]);
      if (invRes.ok)       setInventory(await invRes.json());
      if (ordersRes.ok)    setOrders(await ordersRes.json());
      if (logsRes.ok)      setLogs(await logsRes.json());
      if (analyticsRes.ok) setAnalytics(await analyticsRes.json());
      if (reqRes.ok) {
        const reqs: ChangeRequest[] = await reqRes.json();
        setChangeRequests(reqs);
        if (activeRequest) {
          const updated = reqs.find(r => r.id === activeRequest.id);
          if (updated) setActiveRequest(updated);
        }
      }
    } catch (err) {
      console.error('[fetchAll] Error:', err);
    }
  }, [activeRequest]);

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 4000);
    return () => clearInterval(interval);
  }, [fetchAll]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  // ── Chat Handler (Anthropic API) ───────────────────────────
  const handleSend = async () => {
    const text = chatInput.trim();
    if (!text || isTyping) return;

    const userMsg: ChatMessage = { id: uid(), role: 'user', content: text, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setChatInput('');
    setIsTyping(true);

    try {
      // Build conversation history for Anthropic API
      // Anthropic requires alternating user/assistant turns starting with user
      const historyMessages = messages
        .filter(m => !m.isProcessing)
        .map(m => ({
          role: m.role === 'user' ? 'user' : 'assistant' as 'user' | 'assistant',
          content: m.content,
        }));

      // Ensure history starts with a user message (Anthropic requirement)
      const validHistory = historyMessages.length > 0 && historyMessages[0].role === 'user'
        ? historyMessages
        : [];

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 1000,
          system: ZARA_SYSTEM_PROMPT,
          messages: [
            ...validHistory,
            { role: 'user', content: text },
          ],
        }),
      });

      const data = await response.json();
      const botText: string = data.content?.[0]?.text || 'Lo siento, no pude procesar tu mensaje.';

      // Detect action JSON
      const jsonMatch = botText.match(/\{"action":"PROCESS_CHANGE"[^}]+\}/);

      if (jsonMatch) {
        const actionData = JSON.parse(jsonMatch[0]);
        const cleanText = botText.replace(jsonMatch[0], '').trim();

        setMessages(prev => [...prev, {
          id: uid(), role: 'bot',
          content: cleanText || '¡Perfecto! Procesando tu solicitud...',
          timestamp: new Date(),
        }]);
        setMessages(prev => [...prev, {
          id: uid(), role: 'bot',
          content: '⏳ Verificando stock y validando pedido...',
          timestamp: new Date(),
          isProcessing: true,
        }]);

        // Call the backend
        const res = await fetch('/api/request-change', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId:   actionData.orderId,
            productId: actionData.productId,
            newSize:   actionData.newSize,
            reason:    'Cambio de talla vía Chatbot IA',
          }),
        });

        const result = await res.json();

        // Remove processing indicator
        setMessages(prev => prev.filter(m => !m.isProcessing));

        if (res.ok) {
          // ✅ RUTA OK
          setActiveRequest(result);
          setShowConfirmation(true);
          setMessages(prev => [...prev, {
            id: uid(), role: 'bot',
            content: `✅ ¡Cambio iniciado correctamente!\n\n📋 **ID de solicitud:** ${result.id}\n📦 **Talla:** ${result.oldSize} → ${result.newSize}\n📬 En breve recibirás las instrucciones para devolver el artículo.\n\nPuedes ver el progreso en la pestaña **"Estado"**.`,
            timestamp: new Date(),
          }]);
          setTimeout(() => setActiveView('status'), 1200);
        } else {
          // ⚠️ RUTA ERROR / REVISIÓN
          const errCode = result.error?.split(':')[0] || 'ERR';
          const errDesc = result.error || 'Error desconocido';
          let botReply = '';

          if (errCode === 'EX02') {
            botReply = `⏰ **Fuera de plazo**\nLamentablemente el pedido ${actionData.orderId} superó los 30 días desde la entrega. No es posible gestionar el cambio automáticamente.\n\n¿Quieres que te ponga en contacto con un agente humano?`;
          } else if (errCode === 'EX04') {
            botReply = `😔 **Sin stock disponible**\nLa talla ${actionData.newSize} no está disponible ahora mismo para ese producto. ¿Te gustaría probar con otra talla?`;
          } else if (errCode === 'EX05') {
            botReply = `⚠️ **Solicitud ya activa**\nYa tienes una solicitud de cambio en proceso para ese pedido. Consulta el estado en la pestaña "Estado".`;
          } else {
            botReply = `❌ **No se pudo procesar el cambio**\n${errDesc}\n\n¿Quieres intentarlo con datos diferentes?`;
          }

          setMessages(prev => [...prev, { id: uid(), role: 'bot', content: botReply, timestamp: new Date() }]);
        }
      } else {
        setMessages(prev => [...prev, { id: uid(), role: 'bot', content: botText, timestamp: new Date() }]);
      }
    } catch (err) {
      console.error('[chat] Error:', err);
      setMessages(prev => prev.filter(m => !m.isProcessing));
      setMessages(prev => [...prev, {
        id: uid(), role: 'bot',
        content: '⚠️ Error técnico. Por favor, inténtalo de nuevo en unos segundos.',
        timestamp: new Date(),
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  // ── Cancel request ─────────────────────────────────────────
  const cancelRequest = async (requestId: string) => {
    try {
      const res = await fetch(`/api/requests/${requestId}/cancel`, { method: 'PATCH' });
      if (res.ok) {
        await fetchAll();
        if (activeRequest?.id === requestId) setActiveRequest(null);
      }
    } catch (err) {
      console.error('[cancel] Error:', err);
    }
  };

  // ── Computed values ────────────────────────────────────────
  const filteredOrders = orders.filter(o =>
    o.id.toLowerCase().includes(orderSearch.toLowerCase()) ||
    o.customerName.toLowerCase().includes(orderSearch.toLowerCase()) ||
    o.customerEmail.toLowerCase().includes(orderSearch.toLowerCase())
  );
  const filteredInventory = inventory.filter(p =>
    p.name.toLowerCase().includes(inventorySearch.toLowerCase()) ||
    p.brand.toLowerCase().includes(inventorySearch.toLowerCase()) ||
    p.category.toLowerCase().includes(inventorySearch.toLowerCase())
  );
  const filteredLogs = logFilter === 'ALL' ? logs : logs.filter(l => l.type === logFilter);

  // ─────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', background: '#0F0F0F' }}>

      {/* ── HEADER ── */}
      <header style={{
        height: 60, flexShrink: 0,
        background: '#111', borderBottom: '1px solid #2E2E2E',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 24px', zIndex: 10,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: -1, color: '#FF6900' }}>zalando</div>
          <div style={{
            fontSize: 11, fontWeight: 700, color: '#555', textTransform: 'uppercase',
            letterSpacing: '0.08em', borderLeft: '1px solid #2E2E2E', paddingLeft: 12, marginLeft: 4,
          }}>
            Size Exchange AI
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#00D26A', fontWeight: 600 }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#00D26A', display: 'inline-block', animation: 'pulseDot 2s infinite' }} />
            Sistema Activo
          </div>
          <button onClick={() => setShowHelpModal(true)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '7px 14px',
              background: '#1A1A1A', border: '1px solid #2E2E2E', borderRadius: 8,
              color: '#888', fontSize: 13, fontWeight: 600, cursor: 'pointer',
            }}
          >
            <Headphones size={14} />
            Ayuda
          </button>
          <div style={{
            width: 34, height: 34, borderRadius: '50%',
            background: 'linear-gradient(135deg, #FF6900, #FF8C40)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <User size={16} color="white" />
          </div>
        </div>
      </header>

      {/* ── BODY ── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

        {/* ── SIDEBAR ── */}
        <aside style={{
          width: 200, flexShrink: 0,
          background: '#111', borderRight: '1px solid #2E2E2E',
          display: 'flex', flexDirection: 'column', padding: '16px 8px',
          gap: 2, overflowY: 'auto',
        }}>
          {NAV_ITEMS.map(item => (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '10px 12px', borderRadius: 10, border: 'none',
                background: activeView === item.id ? '#1A1A1A' : 'transparent',
                color: activeView === item.id ? '#FF6900' : '#666',
                cursor: 'pointer', textAlign: 'left', width: '100%',
                transition: 'all 0.15s ease',
              }}
            >
              <item.icon size={16} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{item.label}</div>
                <div style={{ fontSize: 10, color: activeView === item.id ? '#FF6900' : '#444', marginTop: 1 }}>{item.desc}</div>
              </div>
            </button>
          ))}

          <div style={{ flex: 1 }} />

          {/* Quick stats */}
          <div style={{ borderTop: '1px solid #2E2E2E', paddingTop: 12, marginTop: 4 }}>
            <div style={{ fontSize: 10, color: '#444', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8, paddingLeft: 4 }}>
              Sesión actual
            </div>
            <div style={{ background: '#1A1A1A', borderRadius: 8, padding: '8px 10px', fontSize: 11 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#666', marginBottom: 4 }}>
                <span>Solicitudes</span>
                <span style={{ color: '#F5F5F5', fontWeight: 700 }}>{changeRequests.length}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#666' }}>
                <span>Completadas</span>
                <span style={{ color: '#00D26A', fontWeight: 700 }}>
                  {changeRequests.filter(r => r.status === 'COMPLETADO').length}
                </span>
              </div>
            </div>
          </div>
        </aside>

        {/* ── MAIN PANEL ── */}
        <main style={{ flex: 1, display: 'flex', overflow: 'hidden', flexDirection: 'column' }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              style={{ flex: 1, display: 'flex', overflow: 'hidden' }}
            >
              {/* ══════════════════════════════════════ CHAT VIEW ══════════════════════════════════════ */}
              {activeView === 'chat' && (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

                  {/* Chat header */}
                  <div style={{
                    padding: '16px 24px', borderBottom: '1px solid #2E2E2E',
                    display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0,
                  }}>
                    <div style={{
                      width: 44, height: 44, borderRadius: 12,
                      background: 'linear-gradient(135deg, #FF6900, #FF8C40)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0,
                    }} className="animate-orbit-glow">
                      <Bot size={22} color="white" />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 16 }}>ZARA – Asistente Zalando</div>
                      <div style={{ fontSize: 12, color: '#00D26A', display: 'flex', alignItems: 'center', gap: 5 }}>
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#00D26A', display: 'inline-block' }} />
                        En línea · Powered by Claude AI
                      </div>
                    </div>
                    <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                      <button className="btn-ghost" onClick={() => {
                        setMessages([{
                          id: uid(), role: 'bot',
                          content: '¡Hola de nuevo! ¿En qué puedo ayudarte hoy? 😊',
                          timestamp: new Date(),
                        }]);
                        setActiveRequest(null);
                        setShowConfirmation(false);
                      }}>
                        <RefreshCcw size={13} style={{ marginRight: 4, display: 'inline' }} />
                        Nueva sesión
                      </button>
                    </div>
                  </div>

                  {/* Messages */}
                  <div style={{
                    flex: 1, overflowY: 'auto', padding: '24px',
                    display: 'flex', flexDirection: 'column', gap: 12,
                    background: '#0F0F0F',
                  }}>
                    {messages.map((msg) => (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 10, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.25 }}
                        style={{
                          display: 'flex',
                          flexDirection: msg.role === 'user' ? 'row-reverse' : 'row',
                          alignItems: 'flex-end', gap: 10,
                        }}
                      >
                        {/* Avatar */}
                        <div style={{
                          width: 32, height: 32, borderRadius: '50%',
                          background: msg.role === 'user'
                            ? 'linear-gradient(135deg, #FF6900, #FF8C40)'
                            : '#1A1A1A',
                          border: msg.role === 'bot' ? '1px solid #2E2E2E' : 'none',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          flexShrink: 0,
                        }}>
                          {msg.role === 'user' ? <User size={14} color="white" /> : <Bot size={14} color="#FF6900" />}
                        </div>

                        {/* Bubble */}
                        <div style={{
                          maxWidth: '72%',
                          background: msg.role === 'user'
                            ? 'linear-gradient(135deg, #FF6900, #FF8C40)'
                            : msg.isProcessing ? '#111' : '#1A1A1A',
                          border: msg.role === 'bot' ? '1px solid #2E2E2E' : 'none',
                          borderRadius: msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                          padding: '12px 16px',
                          color: '#F5F5F5',
                          fontSize: 14,
                          lineHeight: 1.6,
                          whiteSpace: 'pre-line',
                          opacity: msg.isProcessing ? 0.7 : 1,
                        }}>
                          <div dangerouslySetInnerHTML={{
                            __html: msg.content
                              .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                              .replace(/\*(.*?)\*/g, '<em>$1</em>'),
                          }} />
                          <div style={{ fontSize: 10, marginTop: 4, opacity: 0.5, textAlign: msg.role === 'user' ? 'right' : 'left' }}>
                            {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </motion.div>
                    ))}

                    {/* Typing indicator */}
                    {isTyping && (
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
                        <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#1A1A1A', border: '1px solid #2E2E2E', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Bot size={14} color="#FF6900" />
                        </div>
                        <div style={{ background: '#1A1A1A', border: '1px solid #2E2E2E', borderRadius: 16, padding: '14px 18px', display: 'flex', gap: 5 }}>
                          {[0, 1, 2].map(i => (
                            <span key={i} className="typing-dot" style={{
                              display: 'inline-block', width: 7, height: 7, borderRadius: '50%', background: '#555',
                              animationDelay: `${i * 0.15}s`,
                            }} />
                          ))}
                        </div>
                      </motion.div>
                    )}

                    <div ref={chatEndRef} />
                  </div>

                  {/* Confirmation banner */}
                  <AnimatePresence>
                    {showConfirmation && activeRequest && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 20 }}
                        style={{
                          margin: '0 24px 12px', padding: '14px 18px',
                          background: 'rgba(0,210,106,0.08)',
                          border: '1px solid rgba(0,210,106,0.25)',
                          borderRadius: 12, display: 'flex', alignItems: 'center',
                          gap: 12, flexShrink: 0,
                        }}
                      >
                        <CheckCircle2 size={20} color="#00D26A" />
                        <div style={{ flex: 1, fontSize: 13 }}>
                          <span style={{ fontWeight: 700, color: '#00D26A' }}>Solicitud {activeRequest.id}</span>
                          <span style={{ color: '#888', marginLeft: 6 }}>en proceso →</span>
                          <span style={{ color: '#F5F5F5', marginLeft: 6 }}>
                            {activeRequest.oldSize} → {activeRequest.newSize}
                          </span>
                        </div>
                        <button
                          onClick={() => { setActiveView('status'); setShowConfirmation(false); }}
                          style={{ color: '#00D26A', fontSize: 12, fontWeight: 700, background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
                        >
                          Ver estado <ChevronRight size={12} />
                        </button>
                        <button onClick={() => setShowConfirmation(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#555' }}>
                          <X size={14} />
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Quick prompts */}
                  <div style={{ padding: '0 24px 10px', display: 'flex', gap: 8, flexWrap: 'wrap', flexShrink: 0 }}>
                    {[
                      'Quiero cambiar la talla de mi pedido ORD-123',
                      '¿Cuál es el plazo para cambiar una talla?',
                      'El pedido ORD-789 llegó pequeño',
                    ].map(prompt => (
                      <button
                        key={prompt}
                        onClick={() => { setChatInput(prompt); }}
                        style={{
                          padding: '6px 12px', borderRadius: 99,
                          background: '#1A1A1A', border: '1px solid #2E2E2E',
                          color: '#888', fontSize: 12, cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                        onMouseEnter={e => { (e.target as HTMLElement).style.color = '#F5F5F5'; (e.target as HTMLElement).style.borderColor = '#3A3A3A'; }}
                        onMouseLeave={e => { (e.target as HTMLElement).style.color = '#888'; (e.target as HTMLElement).style.borderColor = '#2E2E2E'; }}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>

                  {/* Input */}
                  <div style={{ padding: '0 24px 20px', display: 'flex', gap: 10, flexShrink: 0 }}>
                    <input
                      className="input-field"
                      value={chatInput}
                      onChange={e => setChatInput(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
                      placeholder="Escribe tu mensaje… (ej: Quiero cambiar mi talla a M)"
                    />
                    <button
                      className="btn-primary"
                      onClick={handleSend}
                      disabled={!chatInput.trim() || isTyping}
                      style={{ padding: '10px 16px', borderRadius: 10 }}
                    >
                      <Send size={16} />
                    </button>
                  </div>
                </div>
              )}

              {/* ══════════════════════════════════════ STATUS VIEW ══════════════════════════════════════ */}
              {activeView === 'status' && (
                <div style={{ flex: 1, display: 'flex', gap: 0, overflow: 'hidden' }}>
                  {/* Left: request list */}
                  <div style={{ width: 280, borderRight: '1px solid #2E2E2E', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    <div style={{ padding: '18px 16px 12px', borderBottom: '1px solid #2E2E2E', flexShrink: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 2 }}>Estado de Solicitudes</div>
                      <div style={{ fontSize: 12, color: '#555' }}>{changeRequests.length} total · Actualiza cada 4s</div>
                    </div>
                    <div style={{ flex: 1, overflowY: 'auto', padding: 8 }}>
                      {changeRequests.length === 0 ? (
                        <div style={{ padding: 24, textAlign: 'center', color: '#555' }}>
                          <Activity size={32} style={{ margin: '0 auto 12px', display: 'block', opacity: 0.3 }} />
                          <div style={{ fontSize: 13 }}>No hay solicitudes</div>
                          <div style={{ fontSize: 11, marginTop: 4 }}>Usa el chatbot para iniciar un cambio</div>
                        </div>
                      ) : (
                        changeRequests.map(req => (
                          <button
                            key={req.id}
                            onClick={() => { setActiveRequest(req); setSelectedRequest(req); }}
                            style={{
                              width: '100%', textAlign: 'left', padding: '12px', borderRadius: 10,
                              background: (selectedRequest?.id === req.id || activeRequest?.id === req.id)
                                ? '#1A1A1A' : 'transparent',
                              border: '1px solid',
                              borderColor: (selectedRequest?.id === req.id || activeRequest?.id === req.id)
                                ? '#FF6900' : 'transparent',
                              cursor: 'pointer', marginBottom: 4,
                              transition: 'all 0.15s ease',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                              <span style={{ fontSize: 12, fontWeight: 700, color: '#F5F5F5' }}>{req.id}</span>
                              <StatusBadge status={req.status} />
                            </div>
                            <div style={{ fontSize: 11, color: '#666' }}>
                              {req.orderId} · {req.oldSize} → {req.newSize}
                            </div>
                            <div style={{ fontSize: 10, color: '#444', marginTop: 3 }}>
                              {formatDate(req.createdAt)} {formatTime(req.createdAt)}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Right: request detail */}
                  <div style={{ flex: 1, overflowY: 'auto', padding: 32 }}>
                    {(!activeRequest && !selectedRequest) ? (
                      <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', color: '#555', gap: 12 }}>
                        <Activity size={48} style={{ opacity: 0.2 }} />
                        <div style={{ fontSize: 15, fontWeight: 600 }}>Selecciona una solicitud</div>
                        <div style={{ fontSize: 13 }}>o inicia un cambio desde el chatbot</div>
                      </div>
                    ) : (() => {
                      const req = selectedRequest || activeRequest!;
                      const completedSteps = req.steps.filter(s => s.status === 'COMPLETED').length;
                      const progress = Math.round((completedSteps / req.steps.length) * 100);

                      return (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ maxWidth: 640, margin: '0 auto' }}>
                          {/* Header */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
                            <div>
                              <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>{req.id}</div>
                              <div style={{ fontSize: 13, color: '#666' }}>Pedido {req.orderId} · {formatDate(req.createdAt)}</div>
                            </div>
                            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                              <StatusBadge status={req.status} />
                              {req.status === 'PROCESANDO' && (
                                <button
                                  onClick={() => cancelRequest(req.id)}
                                  className="btn-ghost"
                                  style={{ fontSize: 12, padding: '5px 10px', color: '#FF4040', borderColor: '#FF4040' }}
                                >
                                  Cancelar
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Summary cards */}
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 24 }}>
                            {[
                              { label: 'Talla anterior', value: req.oldSize, icon: Tag,  color: '#888' },
                              { label: 'Nueva talla',    value: req.newSize, icon: Tag,  color: '#FF6900' },
                              { label: 'Motivo',         value: req.reason,  icon: Info, color: '#4DA6FF' },
                            ].map(({ label, value, icon: Icon, color }) => (
                              <div key={label} style={{ background: '#1A1A1A', border: '1px solid #2E2E2E', borderRadius: 12, padding: 16 }}>
                                <Icon size={14} color={color} style={{ marginBottom: 6 }} />
                                <div style={{ fontSize: 10, color: '#555', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>{label}</div>
                                <div style={{ fontSize: 14, fontWeight: 700, color: color }}>{value}</div>
                              </div>
                            ))}
                          </div>

                          {/* Progress */}
                          <div style={{ background: '#1A1A1A', border: '1px solid #2E2E2E', borderRadius: 14, padding: 24, marginBottom: 20 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                              <span style={{ fontWeight: 700, fontSize: 14 }}>Progreso del cambio</span>
                              <span style={{ color: progress === 100 ? '#00D26A' : '#FF6900', fontWeight: 700 }}>{progress}%</span>
                            </div>
                            <div style={{ height: 6, background: '#2E2E2E', borderRadius: 99, overflow: 'hidden', marginBottom: 20 }}>
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${progress}%` }}
                                transition={{ duration: 0.8, ease: 'easeOut' }}
                                style={{
                                  height: '100%', borderRadius: 99,
                                  background: progress === 100
                                    ? 'linear-gradient(90deg, #00D26A, #00A854)'
                                    : 'linear-gradient(90deg, #FF6900, #FF8C40)',
                                }}
                              />
                            </div>

                            {/* Steps timeline */}
                            <div>
                              {req.steps.map((step, idx) => (
                                <div key={idx} className={`timeline-item ${step.status === 'COMPLETED' ? 'completed' : step.status === 'FAILED' ? 'failed' : 'pending'}`}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{
                                      fontWeight: 600, fontSize: 13,
                                      color: step.status === 'COMPLETED' ? '#00D26A'
                                        : step.status === 'FAILED' ? '#FF4040'
                                        : '#888',
                                    }}>
                                      {step.name}
                                    </span>
                                    <span style={{ fontSize: 11, color: '#444' }}>
                                      {step.status === 'COMPLETED' && step.completedAt
                                        ? formatTime(step.completedAt)
                                        : step.status === 'FAILED' ? '✗ Fallido'
                                        : '⏳ Pendiente'
                                      }
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Return label */}
                          {req.returnLabel && (
                            <div className="confirm-card" style={{ marginBottom: 16 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                                <Download size={18} color="#00D26A" />
                                <span style={{ fontWeight: 700, color: '#00D26A' }}>Etiqueta de devolución lista</span>
                              </div>
                              <p style={{ fontSize: 13, color: '#888', marginBottom: 12 }}>
                                Imprime la etiqueta y pégala en el paquete. Lleva el paquete al punto de entrega más cercano.
                              </p>
                              <a
                                href={req.returnLabel} target="_blank" rel="noreferrer"
                                style={{
                                  display: 'inline-flex', alignItems: 'center', gap: 6,
                                  padding: '8px 16px', borderRadius: 8,
                                  background: '#00D26A', color: 'white',
                                  fontSize: 13, fontWeight: 700, textDecoration: 'none',
                                }}
                              >
                                <Download size={14} /> Descargar etiqueta
                              </a>
                            </div>
                          )}

                          {/* New Order ID */}
                          {req.newOrderId && (
                            <div style={{
                              background: 'rgba(77,166,255,0.08)', border: '1px solid rgba(77,166,255,0.25)',
                              borderRadius: 12, padding: 18,
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                                <Truck size={16} color="#4DA6FF" />
                                <span style={{ fontWeight: 700, color: '#4DA6FF' }}>Nuevo pedido creado</span>
                              </div>
                              <div style={{ fontSize: 13, color: '#888' }}>
                                ID nuevo pedido: <span style={{ color: '#F5F5F5', fontWeight: 700 }}>{req.newOrderId}</span>
                              </div>
                            </div>
                          )}
                        </motion.div>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* ══════════════════════════════════════ HISTORY VIEW ══════════════════════════════════════ */}
              {activeView === 'history' && (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: 28 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexShrink: 0 }}>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 800 }}>Historial de Solicitudes</div>
                      <div style={{ fontSize: 13, color: '#555', marginTop: 2 }}>{changeRequests.length} solicitudes registradas</div>
                    </div>
                    <button className="btn-ghost" onClick={fetchAll} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <RefreshCcw size={13} /> Actualizar
                    </button>
                  </div>

                  {/* Routes summary */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 24, flexShrink: 0 }}>
                    <div className="route-card route-ok">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        <CheckCircle2 size={18} color="#00D26A" />
                        <span style={{ fontWeight: 700, color: '#00D26A', fontSize: 13 }}>✅ RUTA OK</span>
                      </div>
                      <div style={{ fontSize: 26, fontWeight: 800, color: '#F5F5F5' }}>
                        {changeRequests.filter(r => r.status === 'COMPLETADO').length}
                      </div>
                      <div style={{ fontSize: 11, color: '#555' }}>cambios completados</div>
                    </div>
                    <div className="route-card route-review">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        <AlertTriangle size={18} color="#FFB800" />
                        <span style={{ fontWeight: 700, color: '#FFB800', fontSize: 13 }}>⚠️ REVISIÓN</span>
                      </div>
                      <div style={{ fontSize: 26, fontWeight: 800, color: '#F5F5F5' }}>
                        {changeRequests.filter(r => r.status === 'PROCESANDO').length}
                      </div>
                      <div style={{ fontSize: 11, color: '#555' }}>en proceso / revisión</div>
                    </div>
                    <div className="route-card route-error">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        <XCircle size={18} color="#FF4040" />
                        <span style={{ fontWeight: 700, color: '#FF4040', fontSize: 13 }}>❌ ERROR</span>
                      </div>
                      <div style={{ fontSize: 26, fontWeight: 800, color: '#F5F5F5' }}>
                        {changeRequests.filter(r => r.status === 'FALLIDO' || r.status === 'CANCELADO').length}
                      </div>
                      <div style={{ fontSize: 11, color: '#555' }}>fallidos o cancelados</div>
                    </div>
                  </div>

                  {/* Table */}
                  <div style={{ flex: 1, overflowY: 'auto', background: '#111', borderRadius: 14, border: '1px solid #2E2E2E' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid #2E2E2E' }}>
                          {['ID Solicitud', 'Pedido', 'Talla', 'Estado', 'Fecha', 'Acciones'].map(h => (
                            <th key={h} style={{ padding: '14px 16px', textAlign: 'left', color: '#555', fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {changeRequests.length === 0 ? (
                          <tr>
                            <td colSpan={6} style={{ padding: 40, textAlign: 'center', color: '#555' }}>
                              No hay solicitudes en el historial
                            </td>
                          </tr>
                        ) : changeRequests.map(req => (
                          <tr
                            key={req.id}
                            style={{ borderBottom: '1px solid #1A1A1A', transition: 'background 0.15s' }}
                            onMouseEnter={e => (e.currentTarget.style.background = '#1A1A1A')}
                            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                          >
                            <td style={{ padding: '14px 16px', fontWeight: 700, color: '#FF6900' }}>{req.id}</td>
                            <td style={{ padding: '14px 16px' }}>{req.orderId}</td>
                            <td style={{ padding: '14px 16px' }}>
                              <span style={{ color: '#888' }}>{req.oldSize}</span>
                              <ArrowRight size={12} style={{ margin: '0 6px', opacity: 0.4, display: 'inline-block', verticalAlign: 'middle' }} />
                              <span style={{ color: '#FF6900', fontWeight: 700 }}>{req.newSize}</span>
                            </td>
                            <td style={{ padding: '14px 16px' }}>
                              <StatusBadge status={req.status} />
                            </td>
                            <td style={{ padding: '14px 16px', color: '#666', fontSize: 12 }}>{formatDate(req.createdAt)}</td>
                            <td style={{ padding: '14px 16px' }}>
                              <button
                                className="btn-ghost"
                                onClick={() => { setSelectedRequest(req); setActiveView('status'); }}
                                style={{ padding: '5px 10px', fontSize: 12 }}
                              >
                                <Eye size={12} style={{ marginRight: 4, display: 'inline' }} /> Ver
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ══════════════════════════════════════ INVENTORY VIEW ══════════════════════════════════════ */}
              {activeView === 'inventory' && (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: 28 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexShrink: 0 }}>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 800 }}>Inventario en Tiempo Real</div>
                      <div style={{ fontSize: 13, color: '#555', marginTop: 2 }}>{inventory.length} productos disponibles</div>
                    </div>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <div style={{ position: 'relative' }}>
                        <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#555' }} />
                        <input
                          className="input-field"
                          style={{ paddingLeft: 32, width: 220 }}
                          placeholder="Buscar producto..."
                          value={inventorySearch}
                          onChange={e => setInventorySearch(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  <div style={{ flex: 1, overflowY: 'auto' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
                      {filteredInventory.map(product => {
                        const totalStock = Object.values(product.sizes).reduce((a, b) => a + b, 0);
                        const outOfStock = Object.entries(product.sizes).filter(([, qty]) => qty === 0);

                        return (
                          <motion.div
                            key={product.id}
                            layout
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            style={{ background: '#1A1A1A', border: '1px solid #2E2E2E', borderRadius: 14, padding: 20, transition: 'border-color 0.2s' }}
                            onMouseEnter={e => (e.currentTarget.style.borderColor = '#3A3A3A')}
                            onMouseLeave={e => (e.currentTarget.style.borderColor = '#2E2E2E')}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                              <div>
                                <div style={{ fontSize: 13, color: '#555', marginBottom: 3 }}>{product.brand}</div>
                                <div style={{ fontWeight: 700, fontSize: 15 }}>{product.name}</div>
                              </div>
                              <span style={{ fontSize: 11, color: '#888', background: '#222', padding: '3px 8px', borderRadius: 6 }}>{product.category}</span>
                            </div>

                            <div style={{ fontSize: 20, fontWeight: 800, color: '#FF6900', marginBottom: 4 }}>
                              {product.price.toFixed(2)}€
                            </div>
                            <div style={{ fontSize: 11, color: '#555', marginBottom: 14 }}>Color: {product.color}</div>

                            {/* Size grid */}
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                              {Object.entries(product.sizes).map(([size, qty]) => (
                                <div
                                  key={size}
                                  style={{
                                    padding: '4px 10px', borderRadius: 6,
                                    background: qty > 0 ? 'rgba(0,210,106,0.1)' : 'rgba(255,64,64,0.1)',
                                    border: `1px solid ${qty > 0 ? 'rgba(0,210,106,0.25)' : 'rgba(255,64,64,0.25)'}`,
                                    fontSize: 12, fontWeight: 700,
                                    color: qty > 0 ? '#00D26A' : '#FF4040',
                                    textDecoration: qty === 0 ? 'line-through' : 'none',
                                    opacity: qty === 0 ? 0.5 : 1,
                                  }}
                                >
                                  {size}
                                  {qty > 0 && <span style={{ fontSize: 10, marginLeft: 3, opacity: 0.7 }}>({qty})</span>}
                                </div>
                              ))}
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#555' }}>
                              <span>Total: <strong style={{ color: '#F5F5F5' }}>{totalStock}</strong> uds.</span>
                              <span style={{ color: outOfStock.length > 0 ? '#FFB800' : '#00D26A' }}>
                                {outOfStock.length > 0 ? `${outOfStock.length} talla(s) agotada(s)` : '✓ Stock óptimo'}
                              </span>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* ══════════════════════════════════════ ANALYTICS VIEW ══════════════════════════════════════ */}
              {activeView === 'analytics' && (
                <div style={{ flex: 1, overflowY: 'auto', padding: 28 }}>
                  <div style={{ marginBottom: 24 }}>
                    <div style={{ fontSize: 20, fontWeight: 800 }}>Analíticas del Sistema</div>
                    <div style={{ fontSize: 13, color: '#555', marginTop: 2 }}>Métricas en tiempo real del automatizador</div>
                  </div>

                  {analytics ? (
                    <>
                      {/* Main metrics */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 24 }}>
                        {[
                          { label: 'Total solicitudes', value: analytics.totalRequests,     icon: RefreshCcw,  color: '#FF6900' },
                          { label: 'Completadas',        value: analytics.completedRequests, icon: CheckCircle2, color: '#00D26A' },
                          { label: 'En proceso',         value: analytics.processingRequests,icon: Clock,        color: '#FFB800' },
                          { label: 'Fallidas',           value: analytics.failedRequests,    icon: XCircle,      color: '#FF4040' },
                        ].map(({ label, value, icon: Icon, color }) => (
                          <div key={label} className="stat-card">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                              <div style={{ width: 36, height: 36, borderRadius: 10, background: `${color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <Icon size={18} color={color} />
                              </div>
                              <span style={{ fontSize: 12, color: '#666' }}>{label}</span>
                            </div>
                            <div style={{ fontSize: 36, fontWeight: 900, color }}>{value}</div>
                          </div>
                        ))}
                      </div>

                      {/* Success rate */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 24 }}>
                        <div className="stat-card">
                          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Tasa de Éxito</div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                            <div style={{ fontSize: 52, fontWeight: 900, color: parseFloat(analytics.successRate) > 70 ? '#00D26A' : '#FF4040' }}>
                              {analytics.successRate}%
                            </div>
                            <div>
                              <div style={{ height: 6, background: '#2E2E2E', borderRadius: 99, width: 160, marginBottom: 8 }}>
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${analytics.successRate}%` }}
                                  transition={{ duration: 1 }}
                                  style={{ height: '100%', background: 'linear-gradient(90deg, #00D26A, #00A854)', borderRadius: 99 }}
                                />
                              </div>
                              <div style={{ fontSize: 12, color: '#555' }}>
                                {analytics.completedRequests} / {analytics.totalRequests} solicitudes completadas
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="stat-card">
                          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Resumen General</div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            {[
                              { label: 'Total pedidos',         value: analytics.totalOrders,   color: '#4DA6FF' },
                              { label: 'Productos en catálogo', value: analytics.totalProducts,  color: '#FF6900' },
                              { label: 'Solicitudes canceladas',value: changeRequests.filter(r => r.status === 'CANCELADO').length, color: '#888' },
                            ].map(({ label, value, color }) => (
                              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: 13, color: '#666' }}>{label}</span>
                                <span style={{ fontSize: 16, fontWeight: 800, color }}>{value}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Business Routes */}
                      <div className="stat-card" style={{ marginBottom: 24 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Distribución por Ruta de Negocio</div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
                          <div className="route-card route-ok">
                            <div style={{ fontSize: 13, fontWeight: 700, color: '#00D26A', marginBottom: 8 }}>✅ RUTA OK</div>
                            <div style={{ fontSize: 28, fontWeight: 900, color: '#F5F5F5', marginBottom: 4 }}>{analytics.completedRequests}</div>
                            <div style={{ fontSize: 11, color: '#555' }}>Stock disponible · Cambio automático</div>
                            <div style={{ fontSize: 11, color: '#555', marginTop: 6 }}>→ Etiqueta generada automáticamente</div>
                          </div>
                          <div className="route-card route-review">
                            <div style={{ fontSize: 13, fontWeight: 700, color: '#FFB800', marginBottom: 8 }}>⚠️ REVISIÓN</div>
                            <div style={{ fontSize: 28, fontWeight: 900, color: '#F5F5F5', marginBottom: 4 }}>{analytics.processingRequests}</div>
                            <div style={{ fontSize: 11, color: '#555' }}>Datos incompletos · Agente humano</div>
                            <div style={{ fontSize: 11, color: '#555', marginTop: 6 }}>→ Escalado a soporte manual</div>
                          </div>
                          <div className="route-card route-error">
                            <div style={{ fontSize: 13, fontWeight: 700, color: '#FF4040', marginBottom: 8 }}>❌ ERROR</div>
                            <div style={{ fontSize: 28, fontWeight: 900, color: '#F5F5F5', marginBottom: 4 }}>
                              {analytics.failedRequests + changeRequests.filter(r => r.status === 'CANCELADO').length}
                            </div>
                            <div style={{ fontSize: 11, color: '#555' }}>Fallos · 3 reintentos automáticos</div>
                            <div style={{ fontSize: 11, color: '#555', marginTop: 6 }}>→ Registrado en logs del sistema</div>
                          </div>
                        </div>
                      </div>

                      {/* Exceptions */}
                      <div className="stat-card">
                        <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Excepciones Implementadas</div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                          {[
                            { code: 'EX01', label: 'Talla no especificada',    action: 'Bot solicita la talla',          color: '#FFB800' },
                            { code: 'EX02', label: 'Fuera de plazo (>30 días)',action: 'Rechazo con mensaje',            color: '#FF4040' },
                            { code: 'EX03', label: 'Producto no en pedido',    action: 'Error controlado',               color: '#FF4040' },
                            { code: 'EX04', label: 'Sin stock disponible',     action: 'Sugiere tallas alternativas',    color: '#FFB800' },
                            { code: 'EX05', label: 'Múltiples cambios activos',action: 'Aviso y redirige al estado',     color: '#4DA6FF' },
                          ].map(({ code, label, action, color }) => (
                            <div key={code} style={{ background: '#222', borderRadius: 10, padding: '12px 14px', display: 'flex', gap: 12 }}>
                              <span style={{ fontWeight: 800, color, fontSize: 12, minWidth: 36 }}>{code}</span>
                              <div>
                                <div style={{ fontSize: 13, fontWeight: 600 }}>{label}</div>
                                <div style={{ fontSize: 11, color: '#555', marginTop: 2 }}>→ {action}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      {[1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: 80 }} />)}
                    </div>
                  )}
                </div>
              )}

              {/* ══════════════════════════════════════ LOGS VIEW ══════════════════════════════════════ */}
              {activeView === 'logs' && (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: 28 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexShrink: 0 }}>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 800 }}>Logs del Sistema</div>
                      <div style={{ fontSize: 13, color: '#555', marginTop: 2 }}>{logs.length} entradas registradas</div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      {(['ALL', 'INFO', 'SUCCESS', 'WARN', 'ERROR'] as (SystemLog['type'] | 'ALL')[]).map(f => (
                        <button
                          key={f}
                          onClick={() => setLogFilter(f)}
                          style={{
                            padding: '5px 12px', borderRadius: 99, fontSize: 11, fontWeight: 700,
                            cursor: 'pointer', border: '1px solid',
                            background: logFilter === f ? '#FF6900' : 'transparent',
                            borderColor: logFilter === f ? '#FF6900' : '#2E2E2E',
                            color: logFilter === f ? 'white' : '#666',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          {f}
                        </button>
                      ))}
                      <button className="btn-ghost" onClick={fetchAll} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <RefreshCcw size={12} /> Refrescar
                      </button>
                    </div>
                  </div>

                  <div style={{
                    flex: 1, overflowY: 'auto', background: '#0A0A0A',
                    border: '1px solid #2E2E2E', borderRadius: 14, padding: '16px 20px',
                    fontFamily: 'Courier New, monospace',
                  }}>
                    {filteredLogs.length === 0 ? (
                      <div style={{ color: '#555', fontSize: 13, textAlign: 'center', marginTop: 40 }}>
                        No hay logs para mostrar
                      </div>
                    ) : (
                      filteredLogs.map((log, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.01 }}
                          style={{
                            display: 'flex', gap: 16, padding: '6px 0',
                            borderBottom: '1px solid rgba(255,255,255,0.02)',
                            fontSize: 12,
                          }}
                        >
                          <span style={{ color: '#444', minWidth: 80, flexShrink: 0 }}>
                            {new Date(log.timestamp).toLocaleTimeString('es-ES')}
                          </span>
                          <LogBadge type={log.type} />
                          <span style={{
                            color: log.type === 'ERROR' ? '#FF4040'
                              : log.type === 'SUCCESS' ? '#00D26A'
                              : log.type === 'WARN' ? '#FFB800'
                              : '#888',
                          }}>
                            {log.message}
                          </span>
                        </motion.div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* ── FOOTER ── */}
      <footer style={{
        height: 32, flexShrink: 0,
        background: '#080808', borderTop: '1px solid #1A1A1A',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 20px', fontSize: 10, fontFamily: 'monospace', color: '#333',
      }}>
        <div>SERVIDOR: node-eu-west-1a &nbsp;|&nbsp; DB: psql-v14-master &nbsp;|&nbsp; LATENCIA: 24ms &nbsp;|&nbsp; AI: Claude Sonnet 4</div>
        <div>© 2024 Zalando Size Exchange Automator v2.0 · Iker Muñoz</div>
      </footer>

      {/* ════════════════════════════════ HELP MODAL ════════════════════════════════ */}
      <AnimatePresence>
        {showHelpModal && (
          <div
            style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
            onClick={e => { if (e.target === e.currentTarget) setShowHelpModal(false); }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              style={{ background: '#111', border: '1px solid #2E2E2E', borderRadius: 20, width: '100%', maxWidth: 860, maxHeight: '85vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
            >
              {/* Modal header */}
              <div style={{ padding: '20px 24px', borderBottom: '1px solid #2E2E2E', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'linear-gradient(135deg, rgba(255,105,0,0.15), rgba(255,105,0,0.05))' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 42, height: 42, borderRadius: 12, background: 'linear-gradient(135deg, #FF6900, #FF8C40)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <LifeBuoy size={20} color="white" />
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 18 }}>Centro de Ayuda</div>
                    <div style={{ fontSize: 12, color: '#666' }}>Zalando Size Exchange AI</div>
                  </div>
                </div>
                <button onClick={() => setShowHelpModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#555', padding: 8 }}>
                  <X size={20} />
                </button>
              </div>

              <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
                {/* Sidebar */}
                <div style={{ width: 220, borderRight: '1px solid #2E2E2E', padding: 12, overflowY: 'auto', flexShrink: 0 }}>
                  {[
                    { id: 'faq',     icon: HelpCircle,  label: 'FAQ',               desc: 'Preguntas frecuentes' },
                    { id: 'process', icon: RefreshCcw,   label: 'Proceso de cambio', desc: 'Cómo funciona' },
                    { id: 'errors',  icon: AlertCircle,  label: 'Códigos de error',  desc: 'EX01..EX05' },
                    { id: 'contact', icon: Mail,         label: 'Contacto',          desc: 'Hablar con un agente' },
                    { id: 'docs',    icon: BookOpen,     label: 'Documentación',     desc: 'Guías y manuales' },
                  ].map(cat => (
                    <button
                      key={cat.id}
                      onClick={() => setHelpCategory(cat.id)}
                      style={{
                        width: '100%', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 10,
                        padding: '10px 12px', borderRadius: 10, border: 'none', marginBottom: 2,
                        background: helpCategory === cat.id ? '#1A1A1A' : 'transparent',
                        color: helpCategory === cat.id ? '#FF6900' : '#666',
                        cursor: 'pointer', transition: 'all 0.15s ease',
                      }}
                    >
                      <cat.icon size={15} />
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{cat.label}</div>
                        <div style={{ fontSize: 10, opacity: 0.6 }}>{cat.desc}</div>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Content */}
                <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
                  {!helpCategory && (
                    <div style={{ textAlign: 'center', marginTop: 40 }}>
                      <Zap size={40} color="#FF6900" style={{ margin: '0 auto 12px' }} />
                      <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>¿En qué podemos ayudarte?</div>
                      <div style={{ fontSize: 13, color: '#666' }}>Selecciona una categoría del menú</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 24, maxWidth: 360, margin: '24px auto 0' }}>
                        {[
                          { icon: Phone,          label: 'Teléfono',   value: '900 000 000' },
                          { icon: MessageCircle,  label: 'Chat 24/7',  value: '~2 min' },
                        ].map(({ icon: Icon, label, value }) => (
                          <div key={label} style={{ background: '#1A1A1A', border: '1px solid #2E2E2E', borderRadius: 12, padding: 16, textAlign: 'center' }}>
                            <Icon size={20} color="#FF6900" style={{ margin: '0 auto 8px' }} />
                            <div style={{ fontWeight: 700, fontSize: 13 }}>{label}</div>
                            <div style={{ fontSize: 12, color: '#666' }}>{value}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {helpCategory === 'faq' && (
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 20 }}>Preguntas Frecuentes</div>
                      {[
                        { q: '¿Cómo inicio un cambio de talla?',              a: 'Ve al Asistente IA (icono del bot) y cuéntale que quieres cambiar la talla. Solo necesitas el número de pedido y la nueva talla.' },
                        { q: '¿Cuánto tiempo tengo para hacer un cambio?',    a: 'Tienes 30 días desde la fecha de entrega del pedido para solicitar un cambio.' },
                        { q: '¿El cambio tiene algún coste?',                 a: 'No. Los cambios de talla son completamente gratuitos dentro del plazo establecido.' },
                        { q: '¿Puedo cambiar si ya tengo una solicitud activa?', a: 'No es posible tener dos solicitudes simultáneas para el mismo pedido. Espera a que se complete la actual.' },
                        { q: '¿Qué pasa si no hay stock en mi talla?',        a: 'El asistente te lo notificará y te sugerirá tallas alternativas disponibles.' },
                        { q: '¿Cómo obtengo la etiqueta de devolución?',      a: 'Una vez aprobado el cambio, se genera automáticamente. Verás un enlace en la sección "Estado" del pedido.' },
                      ].map(({ q, a }) => (
                        <div key={q} style={{ marginBottom: 16, background: '#1A1A1A', border: '1px solid #2E2E2E', borderRadius: 12, padding: 16 }}>
                          <div style={{ fontWeight: 700, marginBottom: 6, fontSize: 14 }}>{q}</div>
                          <div style={{ fontSize: 13, color: '#888', lineHeight: 1.6 }}>{a}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {helpCategory === 'process' && (
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 20 }}>Cómo funciona el proceso</div>
                      {[
                        { step: '01', title: 'Solicitud via Chatbot',       desc: 'Habla con el asistente IA y proporciona el ID del pedido, producto y nueva talla.',              color: '#FF6900' },
                        { step: '02', title: 'Validación automática',       desc: 'El sistema verifica plazo (<30 días), existencia del pedido y disponibilidad de stock.',       color: '#4DA6FF' },
                        { step: '03', title: 'Ruta OK: Stock disponible',   desc: 'Se genera automáticamente la etiqueta de devolución y el nuevo pedido.',                      color: '#00D26A' },
                        { step: '04', title: 'Recibe la etiqueta',          desc: 'Descarga la etiqueta, empaqueta el artículo y llevalo al punto de recogida más cercano.',      color: '#00D26A' },
                        { step: '05', title: 'Nuevo envío creado',          desc: 'Tu nuevo artículo con la talla correcta se envía automáticamente.',                           color: '#00D26A' },
                      ].map(({ step, title, desc, color }) => (
                        <div key={step} style={{ display: 'flex', gap: 16, marginBottom: 20 }}>
                          <div style={{ width: 40, height: 40, borderRadius: 10, background: `${color}18`, border: `1px solid ${color}30`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <span style={{ fontWeight: 900, fontSize: 13, color }}>{step}</span>
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, marginBottom: 4 }}>{title}</div>
                            <div style={{ fontSize: 13, color: '#888', lineHeight: 1.6 }}>{desc}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {helpCategory === 'errors' && (
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 20 }}>Códigos de Excepción</div>
                      {[
                        { code: 'EX01', title: 'Talla no especificada',           desc: 'El usuario no indicó qué talla quiere.',                      action: 'El chatbot solicita la talla deseada.',           color: '#FFB800' },
                        { code: 'EX02', title: 'Fuera de plazo',                  desc: 'Han pasado más de 30 días desde la entrega.',                 action: 'Se rechaza el cambio y se informa al cliente.',   color: '#FF4040' },
                        { code: 'EX03', title: 'Producto no encontrado en pedido',desc: 'El producto indicado no está en ese pedido.',                 action: 'Error controlado con mensaje descriptivo.',       color: '#FF4040' },
                        { code: 'EX04', title: 'Sin stock disponible',            desc: 'La talla solicitada no tiene unidades disponibles.',          action: 'El asistente sugiere tallas alternativas.',       color: '#FFB800' },
                        { code: 'EX05', title: 'Múltiples cambios activos',       desc: 'Ya existe una solicitud activa para ese pedido.',             action: 'Se redirige al usuario a ver el estado actual.',  color: '#4DA6FF' },
                      ].map(({ code, title, desc, action, color }) => (
                        <div key={code} style={{ marginBottom: 14, background: '#1A1A1A', border: `1px solid ${color}25`, borderRadius: 12, padding: 16 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                            <span style={{ fontWeight: 900, color, fontSize: 13 }}>{code}</span>
                            <span style={{ fontWeight: 700, fontSize: 14 }}>{title}</span>
                          </div>
                          <div style={{ fontSize: 13, color: '#888', marginBottom: 6 }}>{desc}</div>
                          <div style={{ fontSize: 12, color, fontWeight: 600 }}>→ {action}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {helpCategory === 'contact' && (
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 20 }}>Contactar con Soporte</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 24 }}>
                        {[
                          { icon: Phone,         label: 'Teléfono',    value: '900 000 000',     note: 'Lun-Vie 9-18h',   color: '#4DA6FF' },
                          { icon: MessageCircle, label: 'Chat en vivo',value: '24 / 7',           note: '~2 min respuesta', color: '#00D26A' },
                          { icon: Mail,          label: 'Email',       value: 'soporte@zalando.es',note: '< 24 horas',     color: '#FF6900' },
                        ].map(({ icon: Icon, label, value, note, color }) => (
                          <div key={label} style={{ background: `${color}0F`, border: `1px solid ${color}25`, borderRadius: 12, padding: 16, textAlign: 'center' }}>
                            <Icon size={22} color={color} style={{ margin: '0 auto 10px' }} />
                            <div style={{ fontWeight: 700, fontSize: 13 }}>{label}</div>
                            <div style={{ fontSize: 13, color, fontWeight: 700, margin: '4px 0' }}>{value}</div>
                            <div style={{ fontSize: 11, color: '#555' }}>{note}</div>
                          </div>
                        ))}
                      </div>
                      <div style={{ borderTop: '1px solid #2E2E2E', paddingTop: 20 }}>
                        <div style={{ fontWeight: 700, marginBottom: 14 }}>Enviar mensaje</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                          <input className="input-field" placeholder="Tu nombre" />
                          <input className="input-field" type="email" placeholder="Tu email" />
                          <select className="input-field">
                            <option>Selecciona categoría...</option>
                            <option>Problema técnico</option>
                            <option>Consulta sobre pedido</option>
                            <option>Cambio de talla</option>
                            <option>Otro</option>
                          </select>
                          <textarea className="input-field" rows={4} placeholder="Describe tu problema..." style={{ resize: 'vertical' }} />
                          <button className="btn-primary">Enviar mensaje</button>
                        </div>
                      </div>
                    </div>
                  )}

                  {helpCategory === 'docs' && (
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 20 }}>Documentación</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        {[
                          { icon: FileText,   label: 'Manual de Usuario',  meta: 'PDF · 2.5 MB',       action: 'Descargar', color: '#4DA6FF' },
                          { icon: FileText,   label: 'Guía API REST',      meta: 'PDF · 1.8 MB',       action: 'Descargar', color: '#FF6900' },
                          { icon: Video,      label: 'Tutoriales en Video',meta: 'Playlist · 45 min',  action: 'Ver',       color: '#00D26A' },
                          { icon: HelpCircle, label: 'FAQ Completo',       meta: 'HTML · 50 preguntas',action: 'Ver',       color: '#FFB800' },
                        ].map(({ icon: Icon, label, meta, action, color }) => (
                          <div key={label} style={{ background: '#1A1A1A', border: '1px solid #2E2E2E', borderRadius: 12, padding: 16, display: 'flex', gap: 14, alignItems: 'center' }}>
                            <div style={{ width: 42, height: 42, borderRadius: 10, background: `${color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              <Icon size={20} color={color} />
                            </div>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: 700, fontSize: 13 }}>{label}</div>
                              <div style={{ fontSize: 11, color: '#555' }}>{meta}</div>
                            </div>
                            <button style={{ color, fontSize: 12, fontWeight: 700, background: 'none', border: 'none', cursor: 'pointer' }}>
                              {action} →
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}