// Test API endpoints
const http = require('http');

// Helper function to make HTTP requests
function request(method, path, data = null, token = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 3002,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    if (token) {
      options.headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(options, res => {
      let body = '';
      res.on('data', chunk => (body += chunk));
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode,
            data: JSON.parse(body),
          });
        } catch (e) {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

// Test functions
async function testLogin() {
  console.log('\n=== TEST 1: Login ===');
  const result = await request('POST', '/api/v1/auth/login', {
    user_name: 'manager',
    password: 'manager123',
  });
  console.log('Status:', result.status);
  console.log('Response:', JSON.stringify(result.data, null, 2));
  return result.data.data?.accessToken;
}

async function testGetProducts(token) {
  console.log('\n=== TEST 2: Get Products ===');
  const result = await request('GET', '/api/v1/products?page=1&limit=10', null, token);
  console.log('Status:', result.status);
  console.log('Response:', JSON.stringify(result.data, null, 2));
}

async function testCreateProduct(token) {
  console.log('\n=== TEST 3: Create Product ===');
  const result = await request(
    'POST',
    '/api/v1/products',
    {
      name: 'iPhone 15 Pro',
      description: 'Latest iPhone model',
      price: 12000000,
      is_available: true,
    },
    token,
  );
  console.log('Status:', result.status);
  console.log('Response:', JSON.stringify(result.data, null, 2));
  return result.data.data?.id;
}

async function testCreateOrder(token, productId) {
  console.log('\n=== TEST 4: Create Order (Transaction) ===');
  const result = await request(
    'POST',
    '/api/v1/orders',
    {
      client_id: 1,
      currency_type_id: 1,
      truck: 'Toyota Hiace',
      description: 'Test order with transaction',
      items: [
        { product_id: 1, quantity: 2 }, // Laptop: 5,000,000 x 2 = 10,000,000
        { product_id: 2, quantity: 5 }, // Mouse: 150,000 x 5 = 750,000
        // Total: 10,750,000
      ],
    },
    token,
  );
  console.log('Status:', result.status);
  console.log('Response:', JSON.stringify(result.data, null, 2));
  return result.data.data?.id;
}

async function testGetOrders(token) {
  console.log('\n=== TEST 5: Get Orders (Pagination) ===');
  const result = await request('GET', '/api/v1/orders?page=1&limit=10', null, token);
  console.log('Status:', result.status);
  console.log('Response:', JSON.stringify(result.data, null, 2));
}

async function testCreateOperation(token, orderId) {
  console.log('\n=== TEST 6: Create Operation ===');
  const result = await request(
    'POST',
    '/api/v1/operations',
    {
      order_id: orderId,
      status_id: 2, // Processing
      description: 'Order is being processed',
    },
    token,
  );
  console.log('Status:', result.status);
  console.log('Response:', JSON.stringify(result.data, null, 2));
}

async function testCreateAdmin(token) {
  console.log('\n=== TEST 7: Create Admin (MANAGER only) ===');
  const result = await request(
    'POST',
    '/api/v1/admins',
    {
      full_name: 'Test Admin',
      user_name: 'admin01',
      password: 'admin123',
      phone_number: '+998901111111',
      email: 'admin01@example.com',
      role: 'ADMIN',
      description: 'Test admin user',
    },
    token,
  );
  console.log('Status:', result.status);
  console.log('Response:', JSON.stringify(result.data, null, 2));
}

// Run all tests
async function runTests() {
  try {
    // 1. Login
    const token = await testLogin();
    if (!token) {
      console.error('Login failed! Cannot continue tests.');
      return;
    }

    // 2. Get Products
    await testGetProducts(token);

    // 3. Create Product
    const newProductId = await testCreateProduct(token);

    // 4. Create Order with Transaction
    const orderId = await testCreateOrder(token, newProductId);

    // 5. Get Orders with Pagination
    await testGetOrders(token);

    // 6. Create Operation
    if (orderId) {
      await testCreateOperation(token, orderId);
    }

    // 7. Create Admin (MANAGER only)
    await testCreateAdmin(token);

    console.log('\n=== ALL TESTS COMPLETED ===');
  } catch (error) {
    console.error('Test error:', error);
    console.error('Stack:', error.stack);
  }
}

// Run tests
runTests();
