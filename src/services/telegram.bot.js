import TelegramBot from 'node-telegram-bot-api';
import { PrismaClient } from '@prisma/client';
import { sendOTPEmail } from '../utils/email.js';
import config from '../config/index.js';
import logger from '../config/logger.js';

const prisma = new PrismaClient();
const bot = new TelegramBot(config.telegram.botToken, { polling: true });

const userSessions = new Map();

const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const mainKeyboard = {
  reply_markup: {
    keyboard: [['📝 Register', '🔐 Login'], ['👤 Profile', '📦 Orders'], ['ℹ️ Help']],
    resize_keyboard: true,
  },
};

bot.onText(/\/start/, async msg => {
  const chatId = msg.chat.id;
  const telegramId = msg.from.id.toString();

  try {
    const client = await prisma.client.findUnique({
      where: { telegram_id: telegramId },
    });

    if (client) {
      if (!client.is_active) {
        const otp = generateOTP();
        const otpExpires = new Date(Date.now() + 10 * 60 * 1000);

        await prisma.client.update({
          where: { telegram_id: telegramId },
          data: { otp_code: otp, otp_expires: otpExpires },
        });

        if (client.email) {
          await sendOTPEmail(client.email, otp);
        }

        bot.sendMessage(
          chatId,
          `Welcome back ${client.full_name}!\n\n` +
            `Your verification code: ${otp}\n` +
            `Code expires in 10 minutes.\n\n` +
            `Click button below to verify:`,
          {
            reply_markup: {
              inline_keyboard: [[{ text: '✅ Verify Now', callback_data: `verify_${telegramId}` }]],
            },
          },
        );
      } else {
        bot.sendMessage(
          chatId,
          `Welcome back ${client.full_name}! 👋\n\n` +
            `You are already verified. Choose an option:`,
          mainKeyboard,
        );
      }
    } else {
      bot.sendMessage(
        chatId,
        '🌟 Welcome to our service!\n\n' +
          'Please register to continue.\n' +
          'Click /register to start.',
        {
          reply_markup: {
            keyboard: [['📝 Register']],
            resize_keyboard: true,
          },
        },
      );
    }
  } catch (error) {
    logger.error('Start command error:', error);
    bot.sendMessage(chatId, 'An error occurred. Please try again.');
  }
});

bot.onText(/\/register/, async msg => {
  const chatId = msg.chat.id;
  const telegramId = msg.from.id.toString();

  try {
    const existing = await prisma.client.findUnique({
      where: { telegram_id: telegramId },
    });

    if (existing) {
      bot.sendMessage(chatId, 'You are already registered!');
      return;
    }

    userSessions.set(telegramId, { step: 'full_name' });
    bot.sendMessage(chatId, 'Please enter your full name:');
  } catch (error) {
    logger.error('Register error:', error);
    bot.sendMessage(chatId, 'An error occurred. Please try again.');
  }
});

bot.on('callback_query', async query => {
  const chatId = query.message.chat.id;
  const data = query.data;

  if (data.startsWith('verify_')) {
    const telegramId = data.split('_')[1];

    try {
      const client = await prisma.client.findUnique({
        where: { telegram_id: telegramId },
      });

      if (!client) {
        bot.answerCallbackQuery(query.id, { text: 'Client not found!' });
        return;
      }

      if (client.is_active) {
        bot.answerCallbackQuery(query.id, { text: 'Already verified!' });
        return;
      }

      if (!client.otp_code || !client.otp_expires) {
        bot.answerCallbackQuery(query.id, { text: 'No OTP found!' });
        return;
      }

      if (new Date() > client.otp_expires) {
        bot.answerCallbackQuery(query.id, { text: 'OTP expired!' });
        return;
      }

      await prisma.client.update({
        where: { telegram_id: telegramId },
        data: {
          is_active: true,
          otp_code: null,
          otp_expires: null,
        },
      });

      bot.answerCallbackQuery(query.id, { text: '✅ Verified successfully!' });
      bot.sendMessage(
        chatId,
        '✅ Your account has been verified!\n\n' + 'You can now use all features.',
        mainKeyboard,
      );
    } catch (error) {
      logger.error('Verify callback error:', error);
      bot.answerCallbackQuery(query.id, { text: 'Verification failed!' });
    }
  }
});

bot.on('message', async msg => {
  const chatId = msg.chat.id;
  const telegramId = msg.from.id.toString();
  const text = msg.text;

  if (text?.startsWith('/')) return;

  const session = userSessions.get(telegramId);
  if (!session) return;

  try {
    switch (session.step) {
      case 'full_name':
        session.full_name = text;
        session.step = 'phone_number';
        bot.sendMessage(chatId, 'Please enter your phone number:');
        break;

      case 'phone_number':
        session.phone_number = text;
        session.step = 'email';
        bot.sendMessage(chatId, 'Please enter your email:');
        break;

      case 'email':
        session.email = text;
        session.step = 'address';
        bot.sendMessage(chatId, 'Please enter your address:');
        break;

      case 'address':
        session.address = text;
        session.step = 'location';
        bot.sendMessage(chatId, 'Please enter your location:');
        break;

      case 'location': {
        session.location = text;

        const otp = generateOTP();
        const otpExpires = new Date(Date.now() + 10 * 60 * 1000);

        await prisma.client.create({
          data: {
            full_name: session.full_name,
            phone_number: session.phone_number,
            email: session.email,
            address: session.address,
            location: session.location,
            telegram_id: telegramId,
            otp_code: otp,
            otp_expires: otpExpires,
            is_active: false,
          },
        });

        await sendOTPEmail(session.email, otp);

        bot.sendMessage(
          chatId,
          `✅ Registration successful!\n\n` +
            `Your verification code: ${otp}\n` +
            `Also sent to your email: ${session.email}\n\n` +
            `Code expires in 10 minutes.\n\n` +
            `Click to verify:`,
          {
            reply_markup: {
              inline_keyboard: [[{ text: '✅ Verify Now', callback_data: `verify_${telegramId}` }]],
            },
          },
        );

        userSessions.delete(telegramId);
        break;
      }

      case 'verify_otp': {
        const userClient = await prisma.client.findUnique({
          where: { telegram_id: telegramId },
        });

        if (!userClient) {
          bot.sendMessage(chatId, 'Client not found!');
          userSessions.delete(telegramId);
          return;
        }

        if (userClient.otp_code !== text) {
          bot.sendMessage(chatId, '❌ Invalid OTP! Please try again or request a new code.');
          return;
        }

        if (new Date() > userClient.otp_expires) {
          bot.sendMessage(chatId, '❌ OTP expired! Please request a new code.');
          userSessions.delete(telegramId);
          return;
        }

        await prisma.client.update({
          where: { telegram_id: telegramId },
          data: {
            is_active: true,
            otp_code: null,
            otp_expires: null,
          },
        });

        bot.sendMessage(
          chatId,
          '✅ Your account has been verified!\n\n' + 'You can now use all features.',
          mainKeyboard,
        );

        userSessions.delete(telegramId);
        break;
      }
    }
  } catch (error) {
    logger.error('Message handler error:', error);
    bot.sendMessage(chatId, 'An error occurred. Please try again.');
    userSessions.delete(telegramId);
  }
});

bot.onText(/📝 Register/, async msg => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId, 'Use /register command to start registration.');
});

bot.onText(/👤 Profile/, async msg => {
  const chatId = msg.chat.id;
  const telegramId = msg.from.id.toString();

  try {
    const client = await prisma.client.findUnique({
      where: { telegram_id: telegramId },
    });

    if (!client) {
      bot.sendMessage(chatId, 'Please register first!');
      return;
    }

    bot.sendMessage(
      chatId,
      `👤 Your Profile:\n\n` +
        `Name: ${client.full_name}\n` +
        `Phone: ${client.phone_number}\n` +
        `Email: ${client.email}\n` +
        `Address: ${client.address}\n` +
        `Location: ${client.location}\n` +
        `Status: ${client.is_active ? '✅ Active' : '❌ Not Verified'}`,
    );
  } catch (error) {
    logger.error('Profile error:', error);
    bot.sendMessage(chatId, 'An error occurred.');
  }
});

export default bot;
