import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

export async function sendJobNotification({ to, subject, message }) {
  if (!to) {
    return {
      sent: false,
      reason: 'No receiver email provided',
    };
  }

  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.log('Email not configured. Skipping email notification.');

    return {
      sent: false,
      reason: 'Email credentials not configured',
    };
  }

  const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: Number(process.env.EMAIL_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to,
    subject,
    text: message,
  });

  return {
    sent: true,
    reason: 'Email sent successfully',
  };
}