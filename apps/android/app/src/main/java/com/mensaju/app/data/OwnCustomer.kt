package com.mensaju.app.data

import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.jsonPrimitive

/**
 * The person signed in to Clerk as a customer: what organizations write to them, which the team inbox
 * shows beside the conversations of their accounts, as `useOwnCustomer` does in the web
 * (apps/web/lib/ownCustomer.ts). `NeedsPhone` until they have a verified phone.
 */
sealed interface OwnCustomer {
    data object Loading : OwnCustomer
    data object Failed : OwnCustomer

    /** `waiting` when organizations already wrote to their email. */
    data class NeedsPhone(val waiting: Boolean) : OwnCustomer
    data class Ready(val token: String, val customerId: String) : OwnCustomer
}

/** What `POST /auth/clerk` answered, as the state the inbox shows. */
fun ownCustomerFrom(result: Result<CustomerSession>): OwnCustomer = result.fold(
    onSuccess = { OwnCustomer.Ready(it.token, it.customer.id) },
    onFailure = { e ->
        if (e is ApiException && e.code == "phone_required") {
            OwnCustomer.NeedsPhone(e.details?.get("waiting")?.jsonPrimitive?.booleanOrNull == true)
        } else {
            OwnCustomer.Failed
        }
    },
)
