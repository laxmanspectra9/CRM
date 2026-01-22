// src/utils/email.js
const nodemailer = require('nodemailer');

// Create transporter
const createTransporter = () => {
  if (process.env.NODE_ENV === 'development' && !process.env.SMTP_HOST) {
    // Use console logging in development if no SMTP configured
    return null;
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD
    }
  });
};

/**
 * Send email
 * @param {Object} options - Email options
 * @param {string} options.to - Recipient email
 * @param {string} options.subject - Email subject
 * @param {string} options.text - Plain text body
 * @param {string} options.html - HTML body
 */
const sendEmail = async (options) => {
  const transporter = createTransporter();

  if (!transporter) {
    console.log('📧 [DEV] Email would be sent:');
    console.log(`   To: ${options.to}`);
    console.log(`   Subject: ${options.subject}`);
    console.log(`   Body: ${options.text || 'HTML content'}`);
    return { messageId: 'dev-mode' };
  }

  const mailOptions = {
    from: process.env.EMAIL_FROM || 'noreply@crm.local',
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html
  };

  const info = await transporter.sendMail(mailOptions);
  console.log(`📧 Email sent: ${info.messageId}`);
  return info;
};

/**
 * Send template email
 * @param {string} templateName - Template name
 * @param {string} to - Recipient email
 * @param {Object} data - Template data
 */
const sendTemplateEmail = async (templateName, to, data) => {
  // In a full implementation, you would load templates from DB
  // For now, we'll use simple string replacement

  const templates = {
    welcome: {
      subject: 'Welcome to Enterprise CRM!',
      html: `
        <h2>Welcome, ${data.first_name}!</h2>
        <p>Thank you for joining Enterprise CRM. We're excited to have you on board.</p>
        <p>Get started by logging in to your dashboard.</p>
        <p>Best regards,<br>The CRM Team</p>
      `
    },
    task_reminder: {
      subject: `Reminder: ${data.task_title}`,
      html: `
        <h2>Task Reminder</h2>
        <p>Hi ${data.first_name},</p>
        <p>This is a reminder for your task: <strong>${data.task_title}</strong></p>
        <p>Due: ${data.due_date}</p>
        <p>Description: ${data.description || 'No description'}</p>
      `
    }
  };

  const template = templates[templateName];
  if (!template) {
    throw new Error(`Template ${templateName} not found`);
  }

  return sendEmail({
    to,
    subject: template.subject,
    html: template.html
  });
};

module.exports = { sendEmail, sendTemplateEmail };