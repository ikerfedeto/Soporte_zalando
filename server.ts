import express from 'express';
import cors from 'cors';
import path from 'path';
import { createServer as createViteServer } from 'vite';

interface SizeMap {
  [key: string]: number;
}

interface InventoryItem {
  id: string;
  name: string;
  color: string;
  category: string;
  brand: string;
  price: number;
  image?: string;
  sizes: SizeMap;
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

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;

  app.use(cors());
  app.use(express.json());

  // --- MOCK DATA ---
  const inventory: InventoryItem[] = [
    { 
      id: 'prod_1', 
      name: 'Camiseta Zalando Essentials', 
      color: 'Negro',
      category: 'Camisetas',
      brand: 'Zalando Essentials',
      price: 19.99,
      sizes: { 'XS': 15, 'S': 10, 'M': 5, 'L': 0, 'XL': 2, 'XXL': 1 } 
    },
    { 
      id: 'prod_2', 
      name: "Levi's 501 Original", 
      color: 'Azul',
      category: 'Vaqueros',
      brand: "Levi's",
      price: 99.99,
      sizes: { '28': 5, '30': 3, '32': 0, '34': 8, '36': 4 } 
    },
    { 
      id: 'prod_3', 
      name: 'Adidas Stan Smith', 
      color: 'Blanco',
      category: 'Zapatillas',
      brand: 'Adidas',
      price: 89.99,
      sizes: { '38': 6, '39': 8, '40': 12, '41': 4, '42': 0, '43': 1, '44': 3 } 
    },
    {
      id: 'prod_4',
      name: 'Nike Air Max 90',
      color: 'Gris',
      category: 'Zapatillas',
      brand: 'Nike',
      price: 139.99,
      sizes: { '40': 5, '41': 7, '42': 3, '43': 2, '44': 0 }
    },
    {
      id: 'prod_5',
      name: 'Chaqueta North Face',
      color: 'Verde',
      category: 'Chaquetas',
      brand: 'The North Face',
      price: 199.99,
      sizes: { 'S': 3, 'M': 2, 'L': 1, 'XL': 0 }
    },
  ];

  const orders: Order[] = [
    {
      id: 'ORD-123',
      customerId: 'cust_1',
      customerName: 'Juan García',
      customerEmail: 'juan.garcia@email.com',
      items: [{ productId: 'prod_1', size: 'L', quantity: 1, price: 19.99 }],
      orderDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
      deliveryDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      status: 'ENTREGADO',
      total: 19.99
    },
    {
      id: 'ORD-456',
      customerId: 'cust_1',
      customerName: 'Juan García',
      customerEmail: 'juan.garcia@email.com',
      items: [{ productId: 'prod_2', size: '32', quantity: 1, price: 99.99 }],
      orderDate: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
      deliveryDate: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString(),
      status: 'ENTREGADO',
      total: 99.99
    },
    {
      id: 'ORD-789',
      customerId: 'cust_2',
      customerName: 'María López',
      customerEmail: 'maria.lopez@email.com',
      items: [
        { productId: 'prod_3', size: '42', quantity: 1, price: 89.99 },
        { productId: 'prod_4', size: '43', quantity: 1, price: 139.99 }
      ],
      orderDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
      deliveryDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
      status: 'ENTREGADO',
      total: 229.98
    }
  ];

  const changeRequests: ChangeRequest[] = [];
  const systemLogs: SystemLog[] = [];

  const log = (message: string, type: 'INFO' | 'ERROR' | 'WARN' | 'SUCCESS' = 'INFO') => {
    const entry: SystemLog = { timestamp: new Date().toISOString(), message, type };
    systemLogs.push(entry);
    console.log(`[${type}] ${message}`);
  };

  // --- HELPER FUNCTIONS ---
  const getProductDetails = (productId: string): InventoryItem | undefined => {
    return inventory.find(p => p.id === productId);
  };

  const generateReturnLabel = (requestId: string): string => {
    return `https://zalando.com/returns/label/${requestId}`;
  };

  // --- API ENDPOINTS ---

  // GET Inventory
  app.get('/api/inventory', (req, res) => {
    try {
      res.json(inventory);
    } catch (error) {
      log(`Error fetching inventory: ${error}`, 'ERROR');
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  });

  // GET Orders (with optional search)
  app.get('/api/orders', (req, res) => {
    try {
      const { search } = req.query;
      let filteredOrders = orders;
      
      if (search) {
        const searchStr = search.toString().toLowerCase();
        filteredOrders = orders.filter(o => 
          o.id.toLowerCase().includes(searchStr) ||
          o.customerName.toLowerCase().includes(searchStr) ||
          o.customerEmail.toLowerCase().includes(searchStr)
        );
      }

      res.json(filteredOrders);
    } catch (error) {
      log(`Error fetching orders: ${error}`, 'ERROR');
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  });

  // GET Order by ID
  app.get('/api/orders/:id', (req, res) => {
    try {
      const order = orders.find(o => o.id === req.params.id);
      if (!order) {
        return res.status(404).json({ error: 'Pedido no encontrado' });
      }
      res.json(order);
    } catch (error) {
      log(`Error fetching order: ${error}`, 'ERROR');
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  });

  // GET Customer Orders
  app.get('/api/customers/:customerId/orders', (req, res) => {
    try {
      const customerOrders = orders.filter(o => o.customerId === req.params.customerId);
      res.json(customerOrders);
    } catch (error) {
      log(`Error fetching customer orders: ${error}`, 'ERROR');
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  });

  // GET Change Request by ID
  app.get('/api/requests/:id', (req, res) => {
    try {
      const request = changeRequests.find(r => r.id === req.params.id);
      if (!request) {
        return res.status(404).json({ error: 'Solicitud de cambio no encontrada' });
      }
      res.json(request);
    } catch (error) {
      log(`Error fetching change request: ${error}`, 'ERROR');
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  });

  // GET All Change Requests (with pagination)
  app.get('/api/requests', (req, res) => {
    try {
      const { limit = '50', status } = req.query;
      let filteredRequests = changeRequests;

      if (status) {
        filteredRequests = filteredRequests.filter(r => r.status === status);
      }

      const limitedRequests = filteredRequests.slice(-Number(limit)).reverse();
      res.json(limitedRequests);
    } catch (error) {
      log(`Error fetching change requests: ${error}`, 'ERROR');
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  });

  // GET Status
  app.get('/api/status/:id', (req, res) => {
    try {
      const request = changeRequests.find(r => r.id === req.params.id);
      if (!request) {
        return res.status(404).json({ error: 'Solicitud de cambio no encontrada' });
      }
      res.json(request);
    } catch (error) {
      log(`Error fetching status: ${error}`, 'ERROR');
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  });

  // GET Logs (for dashboard)
  app.get('/api/logs', (req, res) => {
    try {
      const { limit = '100' } = req.query;
      res.json(systemLogs.slice(-Number(limit)).reverse());
    } catch (error) {
      log(`Error fetching logs: ${error}`, 'ERROR');
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  });

  // GET Analytics/Metrics
  app.get('/api/analytics', (req, res) => {
    try {
      const totalRequests = changeRequests.length;
      const completedRequests = changeRequests.filter(r => r.status === 'COMPLETADO').length;
      const failedRequests = changeRequests.filter(r => r.status === 'FALLIDO').length;
      const processingRequests = changeRequests.filter(r => r.status === 'PROCESANDO').length;
      
      const successRate = totalRequests > 0 ? (completedRequests / totalRequests * 100).toFixed(1) : '0';
      
      const requestsByReason: Record<string, number> = {};
      changeRequests.forEach(r => {
        requestsByReason[r.reason] = (requestsByReason[r.reason] || 0) + 1;
      });

      const requestsByCategory: Record<string, number> = {};
      changeRequests.forEach(r => {
        const product = getProductDetails(r.productId);
        if (product) {
          requestsByCategory[product.category] = (requestsByCategory[product.category] || 0) + 1;
        }
      });

      res.json({
        totalRequests,
        completedRequests,
        failedRequests,
        processingRequests,
        successRate,
        requestsByReason,
        requestsByCategory,
        totalOrders: orders.length,
        totalProducts: inventory.length
      });
    } catch (error) {
      log(`Error fetching analytics: ${error}`, 'ERROR');
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  });

  // POST Request Change
  app.post('/api/request-change', async (req, res) => {
    const { orderId, productId, newSize, reason } = req.body;
    
    // Validation
    if (!orderId || !productId || !newSize) {
      return res.status(400).json({ error: 'Faltan datos requeridos: orderId, productId, newSize' });
    }

    log(`Procesando solicitud de cambio para Pedido: ${orderId}, Producto: ${productId}, Nueva Talla: ${newSize}`);

    try {
      // 1. Validate Order
      const order = orders.find(o => o.id === orderId);
      if (!order) {
        log(`Pedido ${orderId} no encontrado`, 'ERROR');
        return res.status(404).json({ error: 'EX01: Pedido no encontrado' });
      }

      // 2. EX02: Check Date (<30 days)
      const daysDiff = (Date.now() - new Date(order.orderDate).getTime()) / (1000 * 60 * 60 * 24);
      if (daysDiff > 30) {
        log(`El pedido ${orderId} está fuera del plazo de 30 días (${Math.floor(daysDiff)} días)`, 'WARN');
        return res.status(400).json({ error: 'EX02: Fuera de plazo (máximo 30 días)' });
      }

      // 3. Validate Product in Order
      const item = order.items.find(i => i.productId === productId);
      if (!item) {
        log(`Producto ${productId} no encontrado en el pedido ${orderId}`, 'ERROR');
        return res.status(400).json({ error: 'EX03: Producto no encontrado en el pedido' });
      }

      // 4. Check if already has same size
      if (item.size === newSize) {
        log(`El producto ya tiene la talla ${newSize}`, 'WARN');
        return res.status(400).json({ error: 'EX06: La talla solicitada es igual a la actual' });
      }

      // 5. EX05: Multiple changes - Check if order already has active request
      const existingRequest = changeRequests.find(r => r.orderId === orderId && r.status === 'PROCESANDO');
      if (existingRequest) {
        log(`El pedido ${orderId} ya tiene una solicitud de cambio activa`, 'WARN');
        return res.status(400).json({ error: 'EX05: Ya existe una solicitud de cambio para este pedido' });
      }

      // 6. EX04: Check Stock
      const product = inventory.find(p => p.id === productId);
      if (!product) {
        log(`Producto ${productId} no encontrado en inventario`, 'ERROR');
        return res.status(404).json({ error: 'EX07: Producto no encontrado en inventario' });
      }

      if (!product.sizes[newSize] || product.sizes[newSize] <= 0) {
        log(`Sin stock para el Producto ${productId} en la talla ${newSize}`, 'WARN');
        return res.status(400).json({ error: 'EX04: Sin stock disponible para la talla solicitada' });
      }

      // 7. Process Change (RUTA OK)
      const requestId = `REQ-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
      const newRequest: ChangeRequest = {
        id: requestId,
        orderId,
        productId,
        oldSize: item.size,
        newSize,
        reason: reason || 'Cambio de talla estándar',
        status: 'PROCESANDO',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        steps: [
          { name: 'Validación de pedido', status: 'COMPLETED', completedAt: new Date().toISOString() },
          { name: 'Verificación de stock', status: 'COMPLETED', completedAt: new Date().toISOString() },
          { name: 'Generación de etiqueta de devolución', status: 'PENDING' },
          { name: 'Creación de nuevo pedido', status: 'PENDING' }
        ]
      };

      changeRequests.push(newRequest);
      log(`Solicitud de cambio ${requestId} creada exitosamente`, 'SUCCESS');

      // Simulate async processing
      setTimeout(() => {
        newRequest.steps[2].status = 'COMPLETED';
        newRequest.steps[2].completedAt = new Date().toISOString();
        newRequest.returnLabel = generateReturnLabel(requestId);
        newRequest.updatedAt = new Date().toISOString();
        log(`Etiqueta de devolución generada para ${requestId}`, 'SUCCESS');

        setTimeout(() => {
          newRequest.steps[3].status = 'COMPLETED';
          newRequest.steps[3].completedAt = new Date().toISOString();
          newRequest.status = 'COMPLETADO';
          newRequest.newOrderId = `ORD-NUEVO-${requestId}`;
          newRequest.updatedAt = new Date().toISOString();
          log(`Solicitud de cambio ${requestId} completada con éxito`, 'SUCCESS');
        }, 1500);
      }, 1500);

      res.status(201).json(newRequest);

    } catch (error) {
      log(`System error processing request: ${error}`, 'ERROR');
      res.status(500).json({ error: 'RUTA ERROR: Fallo interno del sistema' });
    }
  });

  // PATCH Cancel Change Request
  app.patch('/api/requests/:id/cancel', (req, res) => {
    try {
      const request = changeRequests.find(r => r.id === req.params.id);
      if (!request) {
        return res.status(404).json({ error: 'Solicitud de cambio no encontrada' });
      }

      if (request.status !== 'PROCESANDO') {
        return res.status(400).json({ error: 'Solo se pueden cancelar solicitudes en procesamiento' });
      }

      request.status = 'CANCELADO';
      request.updatedAt = new Date().toISOString();
      log(`Solicitud de cambio ${request.id} cancelada`, 'WARN');

      res.json(request);
    } catch (error) {
      log(`Error canceling request: ${error}`, 'ERROR');
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  });

  // DELETE Test Data Reset
  app.post('/api/test/reset', (req, res) => {
    try {
      changeRequests.length = 0;
      systemLogs.length = 0;
      log('Datos de prueba reiniciados', 'INFO');
      res.json({ message: 'Datos reiniciados correctamente' });
    } catch (error) {
      log(`Error resetting test data: ${error}`, 'ERROR');
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`Zalando Size Exchange Server running on http://localhost:${PORT}`);
    log('Servidor iniciado correctamente', 'SUCCESS');
  });
}

startServer().catch(error => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
