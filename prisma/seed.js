import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const hashedPassword = await bcrypt.hash('manager123', 10);

  const manager = await prisma.admin.upsert({
    where: { email: 'manager@example.com' },
    update: {},
    create: {
      full_name: 'System Manager',
      user_name: 'manager',
      password: hashedPassword,
      phone_number: '+998901234567',
      email: 'manager@example.com',
      role: 'MANAGER',
      is_creator: true,
      is_active: true,
      description: 'System manager with full access',
    },
  });

  console.log('Manager created:', manager);

  const status1 = await prisma.status.upsert({
    where: { id: BigInt(1) },
    update: {},
    create: {
      name: 'Pending',
      description: 'Order is pending',
    },
  });

  const status2 = await prisma.status.upsert({
    where: { id: BigInt(2) },
    update: {},
    create: {
      name: 'Processing',
      description: 'Order is being processed',
    },
  });

  const status3 = await prisma.status.upsert({
    where: { id: BigInt(3) },
    update: {},
    create: {
      name: 'Completed',
      description: 'Order is completed',
    },
  });

  console.log('Statuses created:', { status1, status2, status3 });

  const currency = await prisma.currency_type.upsert({
    where: { id: BigInt(1) },
    update: {},
    create: {
      name: 'USD',
      description: 'US Dollar',
    },
  });

  console.log('Currency created:', currency);

  const client = await prisma.client.upsert({
    where: { id: BigInt(1) },
    update: {},
    create: {
      full_name: 'John Doe',
      phone_number: '+998901234568',
      address: '123 Main St',
      location: 'Tashkent',
      email: 'john@example.com',
    },
  });

  console.log('Client created:', client);

  const product1 = await prisma.product.upsert({
    where: { id: BigInt(1) },
    update: {},
    create: {
      name: 'Laptop Dell Inspiron',
      description: 'Dell Inspiron 15 3000 Series',
      price: 5000000,
      is_available: true,
    },
  });

  const product2 = await prisma.product.upsert({
    where: { id: BigInt(2) },
    update: {},
    create: {
      name: 'Mouse Logitech',
      description: 'Wireless mouse',
      price: 150000,
      is_available: true,
    },
  });

  console.log('Products created:', { product1, product2 });

  console.log('Seed completed successfully!');
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
