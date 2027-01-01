import Foundation
import UniformTypeIdentifiers

/**
 * Files that can be sent as documents, by extension: `DOCUMENT_TYPES` of `packages/shared-types/src/limits.ts`,
 * copied by hand (androidParity.test.ts checks it). Programs and web pages are left out on purpose.
 */
let documentTypes: [String: String] = [
    "pdf": "application/pdf",
    "doc": "application/msword",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "xls": "application/vnd.ms-excel",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "ppt": "application/vnd.ms-powerpoint",
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "odt": "application/vnd.oasis.opendocument.text",
    "ods": "application/vnd.oasis.opendocument.spreadsheet",
    "odp": "application/vnd.oasis.opendocument.presentation",
    "rtf": "application/rtf",
    "txt": "text/plain",
    "csv": "text/csv",
    "ics": "text/calendar",
    "vcf": "text/vcard",
    "zip": "application/zip",
    "heic": "image/heic",
    "heif": "image/heif",
]

/** What the system's file picker lets choose. */
let documentPickerTypes: [UTType] = documentTypes.keys.sorted().compactMap { UTType(filenameExtension: $0) }

/** The MIME type to send a document as, by its name; nil when it can't be sent (`documentMimeType`). */
func documentMimeType(_ fileName: String) -> String? {
    documentTypes[(fileName.split(separator: ".", omittingEmptySubsequences: false).last ?? "").lowercased()]
}
