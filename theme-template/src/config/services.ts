// Services page configuration (template placeholder values — replace with your services and contact info)

/**
 * Pricing model
 */
export type PricingMode = "fixed" | "negotiable";

/**
 * Delivery method
 */
export type DeliveryMode = "consult" | "hands-on";

/**
 * Service item configuration
 */
export interface ServiceItem {
    id: string;
    title: string;
    icon: string; // Iconify icon name
    description: string;
    deliveryMode: DeliveryMode;
    deliveryLabel: string;
    pricing: PricingMode;
    priceLabel: string; // Shown as the price when fixed (e.g., "¥500+"); when negotiable, shown as a label (e.g., "Contact for quote")
}

/**
 * Chinese service data
 */
export const servicesZh: ServiceItem[] = [
    {
        id: "example-a",
        title: "示例服务 A",
        icon: "tabler:brand-blogger",
        description:
            "在这里写你的服务说明。把 servicesZh / servicesEn 替换成真实内容，或清空数组让页面显示空态。",
        deliveryMode: "hands-on",
        deliveryLabel: "远程交付",
        pricing: "fixed",
        priceLabel: "¥100 起",
    },
    {
        id: "example-b",
        title: "示例服务 B",
        icon: "tabler:message-chatbot",
        description: "第二个示例服务。定价模式支持 fixed（固定价）或 negotiable（议价）。",
        deliveryMode: "consult",
        deliveryLabel: "远程咨询",
        pricing: "negotiable",
        priceLabel: "私聊议价",
    },
];

/**
 * Contact information configuration
 */
export interface ContactInfo {
    wechat: string;
    telegram: string;
    telegramUrl: string;
    email: string;
}

/**
 * Chinese contact information
 */
export const contactZh: ContactInfo = {
    wechat: "your-wechat",
    telegram: "@yourname",
    telegramUrl: "https://t.me/yourname",
    email: "you@example.com",
};

/**
 * English contact information
 */
export const contactEn: ContactInfo = {
    wechat: "your-wechat",
    telegram: "@yourname",
    telegramUrl: "https://t.me/yourname",
    email: "you@example.com",
};

/**
 * English service data
 */
export const servicesEn: ServiceItem[] = [
    {
        id: "example-a",
        title: "Example Service A",
        icon: "tabler:brand-blogger",
        description:
            "Describe your service here. Replace servicesEn / servicesZh with real content, or empty the arrays to show the empty state.",
        deliveryMode: "hands-on",
        deliveryLabel: "Remote",
        pricing: "fixed",
        priceLabel: "From ¥100",
    },
    {
        id: "example-b",
        title: "Example Service B",
        icon: "tabler:message-chatbot",
        description: "Second example service. Pricing modes: fixed or negotiable.",
        deliveryMode: "consult",
        deliveryLabel: "Remote Consult",
        pricing: "negotiable",
        priceLabel: "DM for pricing",
    },
];
