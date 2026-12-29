/* ------------------------------------------------------------------ */
/*  WhatsApp contact helpers.                                          */
/*  Members may publish an opt-in WhatsApp number on their profile;     */
/*  the action button opens a chat with a pre-filled Bangla greeting   */
/*  carrying the sender's name + batch, no typing needed.              */
/* ------------------------------------------------------------------ */

/** Strip a phone number down to digits and normalize to international format. */
export function normalizeWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("880") && digits.length >= 13) return digits;
  if (digits.startsWith("0") && digits.length === 11) return `880${digits.slice(1)}`;
  return digits;
}

/** The auto greeting sent with the chat, carries the sender's identity. */
export function whatsappGreeting(senderName?: string, senderBatch?: string): string {
  if (senderName && senderBatch) {
    return `আসসালামু আলাইকুম! আমি ${senderName}, ব্যাচ ${senderBatch}, BCBHS Alumni portal থেকে বলছি।`;
  }
  return "আসসালামু আলাইকুম! BCBHS Alumni portal থেকে বলছি।";
}

/** Full wa.me deep link for a member's public WhatsApp number. */
export function whatsappChatLink(
  memberWhatsapp: string,
  senderName?: string,
  senderBatch?: string,
): string {
  const number = normalizeWhatsAppNumber(memberWhatsapp);
  const text = encodeURIComponent(whatsappGreeting(senderName, senderBatch));
  return `https://wa.me/${number}?text=${text}`;
}

/** Pre-filled inquiry message for a job-board circular. */
export function jobInquiryMessage(
  jobTitle: string,
  company: string,
  senderName?: string,
  senderBatch?: string,
): string {
  const who =
    senderName && senderBatch
      ? `আমি ${senderName}, ব্যাচ ${senderBatch}`
      : "আমি একজন BCBHS alumnus";
  return `আসসালামু আলাইকুম! ${who}, BCBHS Alumni portal-এর Job Board-এ আপনার "${jobTitle}" (${company}) circular-টা দেখলাম। একটু details জানতে চাই।`;
}

/** wa.me deep link that opens a chat about a specific job post. */
export function jobWhatsappLink(
  posterWhatsapp: string,
  jobTitle: string,
  company: string,
  senderName?: string,
  senderBatch?: string,
): string {
  const number = normalizeWhatsAppNumber(posterWhatsapp);
  const text = encodeURIComponent(jobInquiryMessage(jobTitle, company, senderName, senderBatch));
  return `https://wa.me/${number}?text=${text}`;
}

/** Pre-filled message when contacting a donor from the blood directory
 *  (owner, 2026-12-29): blood context, not the generic greeting, so
 *  the donor knows at once why they are being messaged. */
export function bloodDonorMessage(
  bloodGroup?: string,
  senderName?: string,
  senderBatch?: string,
): string {
  const who =
    senderName && senderBatch
      ? `আমি ${senderName}, ব্যাচ ${senderBatch}, BCBHS Alumni portal থেকে বলছি।`
      : "BCBHS Alumni portal থেকে বলছি।";
  const group = bloodGroup ? `আপনার blood group ${bloodGroup} দেখে message দিলাম, ` : "";
  return `আসসালামু আলাইকুম! ${who} ${group}একজন রোগীর জন্য রক্ত দরকার। আপনি কি দিতে পারবেন?`;
}

/** wa.me deep link that opens a chat with a blood donor. */
export function bloodDonorWhatsappLink(
  donorWhatsapp: string,
  bloodGroup?: string,
  senderName?: string,
  senderBatch?: string,
): string {
  const number = normalizeWhatsAppNumber(donorWhatsapp);
  const text = encodeURIComponent(bloodDonorMessage(bloodGroup, senderName, senderBatch));
  return `https://wa.me/${number}?text=${text}`;
}

/** Pre-filled message when responding to an urgent blood request. */
export function urgentBloodMessage(
  bloodGroup?: string,
  senderName?: string,
  senderBatch?: string,
): string {
  const who =
    senderName && senderBatch ? `আমি ${senderName}, ব্যাচ ${senderBatch}।` : "আমি একজন BCBHS alumnus।";
  const group = bloodGroup ? `${bloodGroup} রক্তের ` : "";
  return `আসসালামু আলাইকুম! ${who} Portal-এ আপনার ${group}urgent request-টা দেখলাম, আমি রক্ত দিতে চাই।`;
}

/** wa.me deep link that opens a chat with an urgent request's attendant. */
export function urgentBloodWhatsappLink(
  contact: string,
  bloodGroup?: string,
  senderName?: string,
  senderBatch?: string,
): string {
  const number = normalizeWhatsAppNumber(contact);
  const text = encodeURIComponent(urgentBloodMessage(bloodGroup, senderName, senderBatch));
  return `https://wa.me/${number}?text=${text}`;
}

export interface UrgentBloodShareFields {
  bloodGroup: string;
  bagsNeeded?: string;
  patientName?: string;
  hospital?: string;
  district?: string;
  contact: string;
  neededBy?: string;
}

/** Ready-to-forward alert text for the alumni WhatsApp group / Facebook
 *  (owner, 2026-12-29): nobody sits on the portal all day, so the
 *  requester shares the request where members actually are. WhatsApp
 *  cannot auto-post into a group, so this is one tap + send. */
export function urgentBloodShareText(r: UrgentBloodShareFields): string {
  const lines = [
    "🩸 জরুরি রক্ত প্রয়োজন",
    `Blood Group: ${r.bloodGroup}${r.bagsNeeded ? ` (${r.bagsNeeded} bag)` : ""}`,
  ];
  if (r.patientName) lines.push(`রোগী: ${r.patientName}`);
  if (r.hospital || r.district) {
    lines.push(`হাসপাতাল: ${[r.hospital, r.district].filter(Boolean).join(", ")}`);
  }
  if (r.neededBy) lines.push(`কখন লাগবে: ${r.neededBy}`);
  lines.push(`যোগাযোগ: ${r.contact}`);
  lines.push("BCBHS Alumni Portal: https://www.bcbhsalumni.org/blood-donors");
  return lines.join("\n");
}

/** WhatsApp share link: opens the chat picker with the alert pre-filled;
 *  the requester picks the official group and taps send. */
export function urgentBloodShareLink(r: UrgentBloodShareFields): string {
  return `https://wa.me/?text=${encodeURIComponent(urgentBloodShareText(r))}`;
}
