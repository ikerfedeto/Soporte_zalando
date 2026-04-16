# Zalando Size Exchange Automator

An AI-powered application to automate size changes in e-commerce, featuring a smart chatbot, real-time inventory validation, and automated return/order processing.

## 🚀 Features

### Core Functionality
- **AI-Powered Chatbot**: Intelligent assistant powered by Gemini AI that guides users through the size exchange process
- **Automated Validation**: Real-time validation of orders, inventory, and exchange policies
- **Return Label Generation**: Automatic generation of return labels for size exchanges
- **Order Tracking**: Complete order lifecycle visualization and tracking
- **Real-time Analytics**: Dashboard with metrics on exchange requests, success rates, and inventory status

### Advanced Features
1. **Order Management**
   - Search and filter orders by ID, customer name, or email
   - Detailed order view with product information
   - Order status tracking (Delivered, In Transit, Cancelled)

2. **Change Request System**
   - Complete history of all exchange requests
   - Real-time status updates with step-by-step progress tracking
   - Multi-step validation process visualization
   - Return label download capability

3. **Inventory Management**
   - Real-time inventory display with stock levels
   - Visual stock indicators (available, low stock, out of stock)
   - Size-specific availability tracking
   - Product categorization and branding

4. **Analytics Dashboard**
   - KPI cards: Total requests, completed, failed, success rate
   - Requests by category breakdown
   - Requests by reason analysis
   - Inventory and order statistics

5. **System Monitoring**
   - Real-time system logs with color-coded severity
   - Exception indicators and error tracking
   - Performance monitoring
   - Automated error logging

### Exception Handling
- **EX01**: Order not found
- **EX02**: Outside 30-day exchange window
- **EX03**: Product not found in order
- **EX04**: No stock available for requested size
- **EX05**: Multiple exchange attempts prevention
- **EX06**: Same size exchange prevention
- **EX07**: Product not found in inventory

## 🛠️ Tech Stack

### Frontend
- **React 19**: UI library
- **TypeScript**: Type safety
- **Tailwind CSS**: Styling
- **Motion (Framer Motion)**: Animations
- **Lucide React**: Icons
- **Vite**: Build tool and dev server

### Backend
- **Express.js**: Node.js web framework
- **TypeScript**: Type safety
- **CORS**: Cross-origin resource sharing

### AI
- **Google Gemini AI**: Natural language processing for chatbot

## 📋 Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- Gemini API key

## 🔧 Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd zalando-size-exchange-automator
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   
   Create a `.env` file in the root directory:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

   > 💡 **Get your Gemini API key**: Visit [Google AI Studio](https://ai.studio/) to create an API key

4. **Start the development server**
   ```bash
   npm run dev
   ```

5. **Open your browser**
   
   Navigate to: `http://localhost:3000`

## 📱 Usage Guide

### Using the Chatbot

1. **Start a conversation**: Click on the "Chat" tab
2. **Request a size exchange**: Type your request (e.g., "I want to change the size of my order")
3. **Provide order information**: The bot will ask for:
   - Order ID (e.g., ORD-123)
   - Product ID (e.g., prod_1)
   - New size desired
4. **Automatic processing**: The system will validate and process your request
5. **View status**: Check the sidebar or "Solicitudes" tab for real-time updates

### Managing Orders

1. **Navigate to "Pedidos" tab**
2. **Search for orders**: Use the search bar to find orders by:
   - Order ID
   - Customer name
   - Customer email
3. **View details**: Click the eye icon to see full order details
4. **Track status**: Monitor order delivery status

### Tracking Exchange Requests

1. **Navigate to "Solicitudes" tab**
2. **View all requests**: See complete history of exchange requests
3. **Check status**: Monitor real-time processing status
4. **Download labels**: Click the download link to get return shipping labels

### Analytics Dashboard

1. **Navigate to "Analytics" tab**
2. **View KPIs**: Key metrics at a glance
3. **Analyze trends**: Breakdown by category and reason
4. **Monitor performance**: Success rates and error tracking

## 🎨 UI Components

### Tab Navigation
- **Chat**: AI-powered conversation interface
- **Pedidos**: Order management and search
- **Solicitudes**: Exchange request history
- **Analytics**: Metrics and insights dashboard

### Sidebar (Right Panel)
- **Exchange Lifecycle**: Visual progress tracker for active requests
- **Inventory**: Real-time stock levels with size breakdown
- **System Logs**: Live monitoring of system operations
- **Exception Indicators**: Current system alerts

## 🔌 API Endpoints

### Orders
- `GET /api/orders` - Get all orders (with optional search)
- `GET /api/orders/:id` - Get specific order details
- `GET /api/customers/:customerId/orders` - Get customer orders

### Inventory
- `GET /api/inventory` - Get current inventory

### Change Requests
- `GET /api/requests` - Get all change requests
- `GET /api/requests/:id` - Get specific request details
- `POST /api/request-change` - Create new change request
- `PATCH /api/requests/:id/cancel` - Cancel a request

### Analytics & Logs
- `GET /api/analytics` - Get analytics metrics
- `GET /api/logs` - Get system logs
- `POST /api/test/reset` - Reset test data

## 🧪 Sample Data

### Available Orders
- **ORD-123**: Camiseta Zalando Essentials (Size L, 10 days ago)
- **ORD-456**: Levi's 501 Original (Size 32, 40 days ago - outside window)
- **ORD-789**: Adidas Stan Smith + Nike Air Max (Sizes 42 & 43, 3 days ago)

### Available Products
- **prod_1**: Camiseta Zalando Essentials - Black (Sizes XS-XXL)
- **prod_2**: Levi's 501 Original - Blue (Sizes 28-36)
- **prod_3**: Adidas Stan Smith - White (Sizes 38-44)
- **prod_4**: Nike Air Max 90 - Grey (Sizes 40-44)
- **prod_5**: Chaqueta North Face - Green (Sizes S-XL)

## 🎯 Business Rules

1. **30-Day Policy**: Orders must be within 30 days of placement
2. **Stock Validation**: New size must be in stock
3. **One Exchange Per Order**: Only one active exchange request per order
4. **Size Difference**: Cannot exchange for the same size
5. **Delivered Orders Only**: Only delivered orders can be exchanged

## 🚨 Error Codes

| Code | Description | Solution |
|------|-------------|----------|
| EX01 | Order not found | Verify order ID |
| EX02 | Outside 30-day window | Order is too old |
| EX03 | Product not in order | Verify product ID matches order |
| EX04 | No stock available | Choose different size or wait for restock |
| EX05 | Multiple exchanges | Order already has active request |
| EX06 | Same size | Select a different size |
| EX07 | Product not in inventory | Product may be discontinued |

## 🏗️ Project Structure

```
zalando-size-exchange-automator/
├── src/
│   ├── App.tsx                 # Main application component
│   ├── main.tsx                # Application entry point
│   ├── index.css               # Global styles
│   └── lib/
│       └── utils.ts            # Utility functions
├── server.ts                   # Express server
├── index.html                  # HTML template
├── package.json                # Dependencies
├── tsconfig.json               # TypeScript configuration
├── vite.config.ts              # Vite configuration
└── .env.example                # Environment variables template
```

## 🎨 Customization

### Theme Colors
Edit `src/index.css` to customize the color scheme:
```css
--color-primary: #FF6900;      /* Zalando Orange */
--color-bg: #F5F5F5;           /* Light Gray Background */
--color-surface: #FFFFFF;      /* White Surface */
--color-text: #1A1A1A;         /* Dark Text */
```

### Adding New Products
Edit `server.ts` to add products to the inventory:
```typescript
const inventory: InventoryItem[] = [
  {
    id: 'prod_X',
    name: 'Product Name',
    color: 'Color',
    category: 'Category',
    brand: 'Brand',
    price: 99.99,
    sizes: { 'S': 10, 'M': 5, 'L': 0 }
  }
];
```

## 🧪 Testing

Test the application with different scenarios:

1. **Successful Exchange**: Use ORD-123 with prod_1, change from L to M
2. **Expired Order**: Try ORD-456 (40 days old - should fail with EX02)
3. **No Stock**: Try to exchange for size L in prod_1 (out of stock)
4. **Same Size**: Try to exchange for the same size (should fail with EX06)

## 🚀 Deployment

### Build for Production
```bash
npm run build
```

### Preview Production Build
```bash
npm run preview
```

### Deploy to Cloud Run / Heroku / VPS
1. Set `NODE_ENV=production`
2. Set `GEMINI_API_KEY` in environment variables
3. Run `npm run build`
4. Start server with `node server.ts` (after compiling TypeScript)

## 📝 Future Enhancements

- [ ] User authentication and authorization
- [ ] Real database integration (PostgreSQL/MongoDB)
- [ ] Email notifications for exchange status
- [ ] Barcode/QR code generation for return labels
- [ ] Multi-language support
- [ ] WebSocket for real-time updates
- [ ] Export analytics to CSV/PDF
- [ ] Mobile app version
- [ ] Image upload for product photos
- [ ] Size recommendation engine

## 📄 License

Apache-2.0

## 👤 Author

Built with ❤️ for Zalando Logistics Automation

## 🆘 Support

For issues or questions:
1. Check the error codes table above
2. Review system logs in the right sidebar
3. Ensure your Gemini API key is valid
4. Verify all dependencies are installed

---

**Version**: 4.2.0  
**Last Updated**: April 2026
