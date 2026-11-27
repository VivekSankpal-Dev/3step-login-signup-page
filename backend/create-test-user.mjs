
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const email = 'testuser@example.com';

  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    console.log('Test user already exists');
    return;
  }

  const hashedPassword = await bcrypt.hash('Test@12345', 12);

  await prisma.user.create({
    data: {
      fullName: 'Test User',
      email,
      mobile: '+919876543210',
      dateOfBirth: new Date('2002-05-15'),
      gender: 'OTHER',
      password: hashedPassword,
      isVerified: true,
    },
  });

  console.log('Test user created successfully');
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
