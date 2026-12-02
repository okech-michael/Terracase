# Implementation decisions

- Preserve the existing PostgreSQL database and its records; use the existing job tables rather than adding a queue migration.
- Process document text locally. Tesseract handles images and scanned PDFs; text PDFs, TXT, and DOCX use local extraction. Apply upload, page, image-size, and extracted-text limits.
- Run document extraction and approved-brief speech synthesis in a separate PostgreSQL worker. Use Windows SAPI for local audio; keep generated files behind authenticated download routes.
- Keep the OpenAI and Gemini credentials in the ignored local API environment file. Do not send complaint content to either provider while external processing approval is disabled.
- Keep demonstration accounts and sample cases fictional and local. Store demo login details only in the ignored local account file.
- Treat email/SMS delivery and payment execution as unavailable integrations; financial records are local case tracking, not money movement.
- Report integration configuration honestly in the admin UI. A configured provider is not proof of live service health; worker execution requires a separate process.
