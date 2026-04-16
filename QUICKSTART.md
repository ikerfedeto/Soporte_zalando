# Quick Start Guide - Zalando Size Exchange Automator

## 🚀 Getting Started in 3 Steps

### Step 1: Set Up Your API Key
Create a `.env` file in the root directory:
```env
GEMINI_API_KEY=your_api_key_here
```

**Get your free API key:**
1. Visit https://ai.studio/
2. Sign in with your Google account
3. Click "Get API Key"
4. Copy and paste it into your `.env` file

### Step 2: Install & Run
```bash
# Install dependencies (if not already done)
npm install

# Start the development server
npm run dev
```

### Step 3: Open Your Browser
Navigate to: **http://localhost:3000**

---

## 🎯 Quick Test: Try These Scenarios

### ✅ Test 1: Successful Exchange
1. Go to the **Chat** tab
2. Type: *"Quiero cambiar la talla de mi pedido"*
3. When asked, provide:
   - Order ID: `ORD-123`
   - Product ID: `prod_1`
   - New size: `M`
4. Watch the magic happen! ✨

### ❌ Test 2: Expired Order (Should Fail)
1. Try the same process with Order ID: `ORD-456`
2. The system will reject it (40 days old - EX02 error)
3. This shows the 30-day policy validation

### ❌ Test 3: No Stock Available (Should Fail)
1. Try to exchange order ORD-123 for size `L`
2. The system will reject it (no stock - EX04 error)
3. This shows inventory validation

---

## 📱 Navigation Guide

### Top Navigation Bar
- **Chat**: AI-powered conversation interface
- **Pedidos**: Search and view all orders
- **Solicitudes**: View all exchange requests history
- **Analytics**: Dashboard with metrics and statistics

### Right Sidebar
- **Ciclo de Vida del Cambio**: Real-time progress tracker for active exchanges
- **Inventario**: Current stock levels with size availability
- **AI Log**: Live system monitoring
- **Excepciones**: Current system alerts

---

## 🎨 Features Overview

### 1. AI Chatbot
- Natural language processing in Spanish
- Guides you through the exchange process step-by-step
- Automatic validation and error handling
- Real-time status updates

### 2. Order Management
- Search orders by ID, name, or email
- Detailed order view with all product information
- Status tracking (Delivered, In Transit, Cancelled)
- Click the 👁️ icon to see full details

### 3. Exchange Requests
- Complete history of all exchange requests
- Real-time status updates
- Download return shipping labels
- Track each step of the process

### 4. Analytics Dashboard
- Total requests, completed, failed
- Success rate percentage
- Breakdown by category and reason
- Inventory and order statistics

### 5. Inventory Tracking
- Real-time stock levels
- Visual indicators:
  - 🟢 Green = Available
  - 🟡 Yellow badge = Low stock (≤3 items)
  - 🔴 Red = Out of stock
- Size-by-size availability breakdown

---

## 🛠️ Pro Tips

### Tip 1: Use the Search Bar
In the **Pedidos** tab, you can search for:
- Order IDs: `ORD-123`
- Customer names: `Juan`
- Email addresses: `juan.garcia`

### Tip 2: Monitor the Sidebar
The right sidebar shows real-time data that updates every 5 seconds:
- Active exchange progress
- Current inventory levels
- System logs
- Exception indicators

### Tip 3: Download Return Labels
When an exchange is completed:
1. Go to **Solicitudes** tab
2. Find your completed request
3. Click **DESCARGAR ETIQUETA** to download the return label

### Tip 4: Check Analytics
The **Analytics** tab shows:
- How many exchanges have been processed
- Success rate
- Most common exchange reasons
- Popular product categories

---

## 🚨 Troubleshooting

### "GEMINI_API_KEY is required"
- Make sure your `.env` file exists and contains a valid API key
- Restart the server after adding the key

### No inventory/orders showing
- The server should be running (`npm run dev`)
- Check the browser console for errors
- Wait 5 seconds for data to load

### Chatbot not responding
- Check your internet connection
- Verify your Gemini API key is valid
- Check the browser console for errors

### Build errors
- Run `npm install` to ensure all dependencies are installed
- Run `npx tsc --noEmit` to check for TypeScript errors

---

## 📊 Sample Data Reference

### Available Orders
| Order ID | Product | Size | Days Old | Status |
|----------|---------|------|----------|--------|
| ORD-123 | Camiseta Zalando | L | 10 | ✅ Can exchange |
| ORD-456 | Levi's 501 | 32 | 40 | ❌ Too old |
| ORD-789 | Adidas + Nike | 42, 43 | 3 | ✅ Can exchange |

### Product Inventory
| ID | Product | Brand | Category | Available Sizes |
|----|---------|-------|----------|----------------|
| prod_1 | Camiseta Essentials | Zalando | Camisetas | XS, S, M, XL, XXL |
| prod_2 | Levi's 501 | Levi's | Vaqueros | 28, 30, 34, 36 |
| prod_3 | Stan Smith | Adidas | Zapatillas | 38, 39, 40, 41, 43, 44 |
| prod_4 | Air Max 90 | Nike | Zapatillas | 40, 41, 42, 43 |
| prod_5 | Chaqueta North Face | TNF | Chaquetas | S, M, L |

---

## 🎓 Learning Path

1. **Start with Chat**: Try requesting an exchange
2. **Explore Orders**: Search for different orders
3. **Check Requests**: View the exchange history
4. **View Analytics**: See the impact of your actions
5. **Monitor Logs**: Watch the system work in real-time

---

## 💡 Did You Know?

- The system validates 7 different exception types
- Return labels are automatically generated
- Inventory updates in real-time
- All exchanges are tracked for audit purposes
- The AI chatbot remembers conversation context

---

## 🆘 Need Help?

1. Check the **System Logs** in the right sidebar
2. Look for **Exception Indicators** 
3. Review error messages in the chat
4. Check the browser console (F12) for technical errors

---

**Ready to start? Open http://localhost:3000 and enjoy! 🎉**
