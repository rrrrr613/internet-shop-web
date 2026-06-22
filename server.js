import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// ===== ТОВАРЫ =====
const products = [
    { id: '1', name: 'Ноутбук ASUS ROG Zephyrus', price: 129999, stock: 5, category: 'Электроника', description: 'Мощный игровой ноутбук с RTX 4080' },
    { id: '2', name: 'Мышь Logitech G502 X', price: 5990, stock: 20, category: 'Аксессуары', description: 'Игровая мышь с подсветкой и 10 кнопками' },
    { id: '3', name: 'Коврик Razer Goliathus', price: 1500, stock: 50, category: 'Аксессуары', description: 'Большой коврик с подсветкой Chroma RGB' },
    { id: '4', name: 'Монитор LG UltraGear 27"', price: 45990, stock: 8, category: 'Электроника', description: '27-дюймовый монитор с частотой 240 Гц' },
    { id: '5', name: 'Наушники Sony WH-1000XM5', price: 34990, stock: 12, category: 'Аксессуары', description: 'Беспроводные наушники с шумоподавлением' },
    { id: '6', name: 'Клавиатура Logitech G Pro', price: 12990, stock: 15, category: 'Аксессуары', description: 'Механическая игровая клавиатура' },
    { id: '7', name: 'SSD Samsung 970 EVO Plus', price: 8990, stock: 30, category: 'Комплектующие', description: '1TB NVMe M.2 SSD' },
    { id: '8', name: 'Видеокарта RTX 4070', price: 79990, stock: 3, category: 'Комплектующие', description: '12GB GDDR6X, Ray Tracing' },
];

// ===== КОРЗИНЫ =====
const carts = new Map();

function getCart(userId) {
    if (!carts.has(userId)) {
        carts.set(userId, []);
    }
    return carts.get(userId);
}

// ===== API =====

// Получить все товары
app.get('/api/products', (req, res) => {
    res.json(products);
});

// Поиск товаров
app.get('/api/products/search', (req, res) => {
    const q = req.query.q?.toLowerCase() || '';
    const result = products.filter(p => 
        p.name.toLowerCase().includes(q) || 
        p.description.toLowerCase().includes(q)
    );
    res.json(result);
});

// Фильтр по категории
app.get('/api/products/category/:category', (req, res) => {
    const result = products.filter(p => p.category === req.params.category);
    res.json(result);
});

// Получить корзину
app.get('/api/cart/:userId', (req, res) => {
    const cart = getCart(req.params.userId);
    const items = cart.map(item => {
        const product = products.find(p => p.id === item.productId);
        return { product, quantity: item.quantity };
    });
    const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);
    const baseTotal = items.reduce((sum, i) => sum + (i.product ? i.product.price * i.quantity : 0), 0);
    res.json({ items, totalItems, baseTotal });
});

// Добавить в корзину
app.post('/api/cart/:userId/add', (req, res) => {
    try {
        const { productId, quantity = 1 } = req.body;
        const product = products.find(p => p.id === productId);
        if (!product) {
            return res.status(404).json({ error: 'Товар не найден' });
        }
        if (product.stock < quantity) {
            return res.status(400).json({ error: 'Недостаточно товара' });
        }

        const cart = getCart(req.params.userId);
        const existing = cart.find(item => item.productId === productId);
        if (existing) {
            if (product.stock < existing.quantity + quantity) {
                return res.status(400).json({ error: 'Недостаточно товара' });
            }
            existing.quantity += quantity;
        } else {
            cart.push({ productId, quantity });
        }
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Удалить из корзины
app.delete('/api/cart/:userId/remove/:productId', (req, res) => {
    try {
        const cart = getCart(req.params.userId);
        const index = cart.findIndex(item => item.productId === req.params.productId);
        if (index !== -1) {
            cart.splice(index, 1);
        }
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Обновить количество
app.put('/api/cart/:userId/update', (req, res) => {
    try {
        const { productId, quantity } = req.body;
        const cart = getCart(req.params.userId);
        const item = cart.find(item => item.productId === productId);
        if (!item) {
            return res.status(404).json({ error: 'Товар не найден в корзине' });
        }
        const product = products.find(p => p.id === productId);
        if (product && product.stock < quantity) {
            return res.status(400).json({ error: 'Недостаточно товара' });
        }
        if (quantity <= 0) {
            const index = cart.indexOf(item);
            cart.splice(index, 1);
        } else {
            item.quantity = quantity;
        }
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Оформить заказ
app.post('/api/order/:userId', (req, res) => {
    try {
        const { discountRate = 0, isExpress = false, deliveryAddress = '' } = req.body;
        const cart = getCart(req.params.userId);
        if (cart.length === 0) {
            return res.status(400).json({ error: 'Корзина пуста' });
        }

        const items = cart.map(item => {
            const product = products.find(p => p.id === item.productId);
            return { product, quantity: item.quantity };
        });

        const baseTotal = items.reduce((sum, i) => sum + (i.product ? i.product.price * i.quantity : 0), 0);
        const discountAmount = baseTotal * (discountRate || 0);
        const deliveryCost = baseTotal >= 3000 ? 0 : (isExpress ? 1000 : 500);
        const total = baseTotal - discountAmount + deliveryCost;

        // Очищаем корзину
        carts.set(req.params.userId, []);

        res.json({
            success: true,
            order: {
                userId: req.params.userId,
                baseTotal,
                discountAmount,
                deliveryCost,
                totalAmount: total,
                deliveryAddress,
                status: 'pending',
                items: items.map(i => ({
                    name: i.product.name,
                    quantity: i.quantity,
                    price: i.product.price
                }))
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Главная страница
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Запуск сервера
app.listen(PORT, () => {
    console.log(`\n🚀 Сервер запущен: http://localhost:${PORT}`);
    console.log(`📦 Товаров в каталоге: ${products.length}`);
    console.log(`✨ Нажмите Ctrl+C для остановки\n`);
});