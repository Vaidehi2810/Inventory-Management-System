const nodemailer = require('nodemailer');

async function sendDispatchEmail({ to, customerName, orderNo, dispatchNo, deliveryBoy, address }) {
  const subject = `Order ${orderNo} Dispatched (${dispatchNo}) — Live Tracking Details`;
  const text = [
    `Hello ${customerName || 'Customer'},`,
    '',
    `Great news! Your order ${orderNo} has been dispatched.`,
    `Dispatch Reference: ${dispatchNo}`,
    `Driver / Rider Name: ${deliveryBoy?.name || '-'}`,
    `Driver Mobile: ${deliveryBoy?.phone || '-'}`,
    `Vehicle Number: ${deliveryBoy?.vehicleNo || '-'}`,
    `Delivery Address: ${address || 'Standard Delivery Address'}`,
    '',
    'Log in to your Customer Portal and open Order Tracking Map to follow live route progress.',
  ].join('\n');

  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS || !to) {
    console.log(`[Dispatch Notification Preview] To: ${to || 'N/A'} | ${subject}`);
    return { sent: false, reason: 'SMTP not configured; saved in-app notification' };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
    });
    return { sent: true };
  } catch (err) {
    console.error('Email delivery error:', err.message);
    return { sent: false, reason: err.message };
  }
}

module.exports = { sendDispatchEmail };
