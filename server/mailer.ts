import nodemailer from 'nodemailer';

// Configuração do transporter baseada nas variáveis de ambiente
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.sendgrid.net',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER || 'apikey',
    pass: process.env.SMTP_PASS || '',
  },
});

export async function sendEmail(to: string, subject: string, htmlContent: string) {
  if (process.env.NODE_ENV !== 'production' && !process.env.SMTP_PASS) {
    console.log(`[DEV MODE - E-mail Simulado]\nPara: ${to}\nAssunto: ${subject}\nConteúdo: ${htmlContent}`);
    return true;
  }

  try {
    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || '"Consultio Med" <no-reply@consultiomed.com>',
      to,
      subject,
      html: htmlContent,
    });
    console.log(`Mensagem enviada com sucesso: ${info.messageId}`);
    return true;
  } catch (error) {
    console.error('Erro ao disparar email:', error);
    return false;
  }
}

export async function sendInviteEmail(email: string, role: string, token: string) {
  const inviteLink = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/accept-invite?token=${token}`;
  
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2>Bem-vindo à Consultio Med!</h2>
      <p>Você foi convidado para integrar nossa clínica como <strong>${role}</strong>.</p>
      <p>Clique no botão abaixo para criar sua senha e acessar o sistema:</p>
      <a href="${inviteLink}" style="display: inline-block; padding: 10px 20px; background-color: #007bff; color: white; text-decoration: none; border-radius: 5px;">Aceitar Convite</a>
      <p style="margin-top: 30px; font-size: 12px; color: #666;">Se você não esperava por este e-mail, por favor, ignore-o.</p>
    </div>
  `;
  
  return sendEmail(email, 'Convite de Acesso - Consultio Med', html);
}

export async function sendClinicWelcomeEmail(email: string, plainTextPassword?: string, clinicName: string = 'Sua Clínica', loginUrl: string = process.env.FRONTEND_URL || 'https://app.woomed.com') {
  const passwordSection = plainTextPassword 
    ? `
      <div style="background-color: #f8fafc; border-left: 4px solid #14b8a6; padding: 15px; margin: 20px 0;">
        <p style="margin: 0 0 10px 0; color: #475569; font-size: 14px;">Suas credenciais de acesso temporárias:</p>
        <p style="margin: 0; font-weight: bold; color: #0f172a;">E-mail: ${email}</p>
        <p style="margin: 5px 0 0 0; font-weight: bold; color: #0f172a;">Senha: ${plainTextPassword}</p>
        <p style="margin: 10px 0 0 0; font-size: 12px; color: #ef4444;">Atenção: Recomendamos que altere sua senha após o primeiro login.</p>
      </div>`
    : `
      <div style="background-color: #f8fafc; border-left: 4px solid #14b8a6; padding: 15px; margin: 20px 0;">
        <p style="margin: 0; color: #475569; font-size: 14px;">Acesse a plataforma utilizando seu e-mail (<strong>${email}</strong>) e a senha definida por você ou pelo administrador durante o cadastro.</p>
      </div>`;

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
      <div style="background: linear-gradient(135deg, #0f766e 0%, #047857 100%); padding: 30px 20px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 24px;">Bem-vindo ao WooMed</h1>
        <p style="color: #ccfbf1; margin: 10px 0 0 0; font-size: 16px;">Sua clínica foi configurada com sucesso!</p>
      </div>
      
      <div style="padding: 30px 20px; color: #334155;">
        <p style="font-size: 16px; line-height: 1.5; margin-top: 0;">Olá, administrador(a) da <strong>${clinicName}</strong>,</p>
        <p style="font-size: 16px; line-height: 1.5;">O seu ambiente de gestão no WooMed está pronto para uso. Já preparamos tudo para que você possa começar a gerenciar seus pacientes, agendas e inteligência artificial.</p>
        
        ${passwordSection}
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${loginUrl}" style="display: inline-block; padding: 14px 28px; background-color: #0d9488; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; box-shadow: 0 4px 6px -1px rgba(13, 148, 136, 0.2);">
            Acessar o Painel
          </a>
        </div>
        
        <p style="font-size: 14px; color: #64748b; line-height: 1.5; margin-bottom: 0;">
          Se você tiver qualquer dúvida, nossa equipe de suporte está à disposição.
        </p>
      </div>
      
      <div style="background-color: #f8fafc; padding: 15px 20px; text-align: center; border-top: 1px solid #e2e8f0;">
        <p style="font-size: 12px; color: #94a3b8; margin: 0;">© ${new Date().getFullYear()} WooMed - Consultio Med. Todos os direitos reservados.</p>
      </div>
    </div>
  `;
  
  return sendEmail(email, 'Bem-vindo ao WooMed - Acesso Liberado', html);
}
