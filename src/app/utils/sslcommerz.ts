
import config from "../config";
import SSLCommerzPayment from "sslcommerz-lts";

interface ISSLCOMMERZPayload {
    total_amount: number;
    currency: string;
    tran_id: string;

    success_url: string;
    fail_url: string;
    cancel_url: string;
    ipn_url: string;

    shipping_method: string;
    product_name: string;
    product_category: string;
    product_profile: string;

    cus_name: string;
    cus_email: string;
    cus_phone: string;

    cus_add1: string;
    cus_city: string;
    cus_postcode: string;
    cus_country: string;
}

const init = async (payload: ISSLCOMMERZPayload) => {
    const storeId = config.ssl_store_id;
    const storePassword = config.ssl_store_password;

    if (!storeId || !storePassword) {
        throw new Error("SSLCommerz credentials are missing");
    }

    const isLive = String(config.ssl_live).toLowerCase() === "true";

    const sslcz = new SSLCommerzPayment(
        storeId,
        storePassword,
        isLive
    );

    const response = await sslcz.init(payload);

    if (
        response?.status !== "SUCCESS" ||
        !response?.GatewayPageURL
    ) {
        throw new Error(
            response?.failedreason || "SSLCommerz initialization failed"
        );
    }

    return response;
};

export const sslcommerz = {
    init,
};
