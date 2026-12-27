import { PaymentGateway } from "../../../generated/prisma/enums";

export interface ICreatePayment {
    planId: string,
}

export interface ISSLCOMMERZSuccessPayload {
    val_id: string;
    tran_id: string;
    status?: string;
    amount?: string;
    currency?: string;
    value_a?: string;
    value_b?: string;
    value_c?: string;
}

export interface IPaymentHistoryQuery {
    page?: string;
    limit?: string;
}
