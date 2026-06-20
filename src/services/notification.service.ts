import { prisma } from "@/lib/db";
import { sendSMS } from "@/lib/sms";
import { format } from "date-fns";

export async function checkLowStock(branchId: string): Promise<number> {
  const lowStockItems = await prisma.inventory.findMany({
    where: {
      branchId,
      product: { isActive: true },
    },
    include: {
      product: {
        select: {
          name: true,
          units: { where: { isBaseUnit: true }, select: { unitName: true } },
        },
      },
    },
  });

  const alerts = lowStockItems.filter(
    (i) => i.reorderLevel > 0 && i.quantity <= i.reorderLevel
  );

  let created = 0;

  for (const item of alerts) {
    // Check if we already have an unread notification for this product
    const existing = await prisma.notification.findFirst({
      where: {
        branchId,
        productId: item.productId,
        type: "LOW_STOCK",
        isRead: false,
      },
    });

    if (!existing) {
      const unitName = item.product.units[0]?.unitName || "units";
      await prisma.notification.create({
        data: {
          branchId,
          type: "LOW_STOCK",
          title: `Low Stock: ${item.product.name}`,
          message: `${item.product.name} has ${item.quantity} ${unitName}(s) remaining. Reorder level is ${item.reorderLevel}.`,
          productId: item.productId,
        },
      });
      created++;
    }
  }

  return created;
}

export async function checkExpiringProducts(branchId: string): Promise<number> {
  const sixtyDays = new Date();
  sixtyDays.setDate(sixtyDays.getDate() + 60);

  const expiringBatches = await prisma.batch.findMany({
    where: {
      branchId,
      quantityRemaining: { gt: 0 },
      expirationDate: { not: null, lte: sixtyDays },
    },
    include: {
      product: { select: { name: true } },
    },
    orderBy: { expirationDate: "asc" },
  });

  let created = 0;
  const now = new Date();

  for (const batch of expiringBatches) {
    const isExpired = batch.expirationDate! < now;
    const type = isExpired ? "EXPIRED" : "EXPIRING";

    const existing = await prisma.notification.findFirst({
      where: {
        branchId,
        productId: batch.productId,
        type,
        isRead: false,
      },
    });

    if (!existing) {
      const dateStr = format(batch.expirationDate!, "MMM dd, yyyy");
      await prisma.notification.create({
        data: {
          branchId,
          type,
          title: isExpired
            ? `Expired: ${batch.product.name}`
            : `Expiring Soon: ${batch.product.name}`,
          message: isExpired
            ? `${batch.product.name} (Batch: ${batch.batchNumber || "N/A"}) expired on ${dateStr}. ${batch.quantityRemaining} units remaining.`
            : `${batch.product.name} (Batch: ${batch.batchNumber || "N/A"}) expires on ${dateStr}. ${batch.quantityRemaining} units remaining.`,
          productId: batch.productId,
        },
      });
      created++;
    }
  }

  return created;
}

export async function sendNotificationSMS(branchId: string): Promise<number> {
  // Get owner/admin phone numbers for this branch
  const managers = await prisma.user.findMany({
    where: {
      branchId,
      isActive: true,
      role: { in: ["OWNER", "ADMIN", "BRANCH_MANAGER"] },
      phone: { not: null },
    },
    select: { phone: true, firstName: true },
  });

  if (managers.length === 0) return 0;

  // Get unread critical notifications
  const notifications = await prisma.notification.findMany({
    where: {
      branchId,
      isRead: false,
      type: { in: ["LOW_STOCK", "EXPIRED"] },
    },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  if (notifications.length === 0) return 0;

  // Build summary message
  const lowStock = notifications.filter((n) => n.type === "LOW_STOCK");
  const expired = notifications.filter((n) => n.type === "EXPIRED");

  let message = "Woodwards Pharmacy Alert:\n";
  if (lowStock.length > 0) {
    message += `${lowStock.length} product(s) low on stock.\n`;
  }
  if (expired.length > 0) {
    message += `${expired.length} product(s) expired.\n`;
  }
  message += "Check the system for details.";

  let sent = 0;
  for (const manager of managers) {
    if (manager.phone) {
      const result = await sendSMS(manager.phone, message);
      if (result.success) sent++;
    }
  }

  return sent;
}

export async function runNotificationCheck(branchId: string) {
  const lowStockCount = await checkLowStock(branchId);
  const expiringCount = await checkExpiringProducts(branchId);

  let smsSent = 0;
  if (lowStockCount > 0 || expiringCount > 0) {
    smsSent = await sendNotificationSMS(branchId);
  }

  return { lowStockCount, expiringCount, smsSent };
}
