package com.mensaju.app.media

/**
 * Files that can be sent as documents, by extension: `DOCUMENT_TYPES` of
 * `packages/shared-types/src/limits.ts`, copied by hand. Programs and web pages are left out on purpose.
 */
private val DOCUMENT_TYPES = mapOf(
    "pdf" to "application/pdf",
    "doc" to "application/msword",
    "docx" to "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "xls" to "application/vnd.ms-excel",
    "xlsx" to "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "ppt" to "application/vnd.ms-powerpoint",
    "pptx" to "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "odt" to "application/vnd.oasis.opendocument.text",
    "ods" to "application/vnd.oasis.opendocument.spreadsheet",
    "odp" to "application/vnd.oasis.opendocument.presentation",
    "rtf" to "application/rtf",
    "txt" to "text/plain",
    "csv" to "text/csv",
    "ics" to "text/calendar",
    "vcf" to "text/vcard",
    "zip" to "application/zip",
    "heic" to "image/heic",
    "heif" to "image/heif",
)

/** The types the system file picker offers: every document type, so nothing else can be chosen. */
val DOCUMENT_PICKER_TYPES: Array<String> = DOCUMENT_TYPES.values.distinct().toTypedArray() +
    // Some phones name a few of them differently; the name's extension still decides.
    arrayOf("text/x-vcard", "text/comma-separated-values", "application/x-zip-compressed")

/** The MIME type to send a document as, by its name; null when it can't be sent (`documentMimeType`). */
fun documentMimeType(fileName: String): String? = DOCUMENT_TYPES[fileName.substringAfterLast('.').lowercase()]
