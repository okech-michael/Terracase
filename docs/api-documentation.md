# API Documentation

## Authentication

Public registration always assigns the `complainant` role.

Protected routes require `Authorization: Bearer <access_token>`. Browser clients receive refresh sessions through an HttpOnly cookie.

### Register

`POST /api/v1/auth/register`

```json
{"name":"Full Name","email":"person@example.com","password":"SecurePass123!"}
```

### Login

`POST /api/v1/auth/login`

### Current user

`GET /api/v1/auth/me`

### Refresh

`POST /api/v1/auth/refresh`

Refresh tokens are single-use and are rotated. A revoked or reused session is rejected.

### Logout

`POST /api/v1/auth/logout`

Revokes the active refresh session.

## Role permissions

- Complainant: own profile and own complaint workflow
- Huduma staff: authorised assisted intake
- Registry officer: complaint and case registration
- Investigator: assigned cases and authorised documents
- ADR officer: authorised ADR records and payments
- Admin: user and role administration
- Advocate: authorised response and submission workflow

Administrator-only endpoints:

- `GET /api/v1/auth/users`
- `PATCH /api/v1/auth/users/{user_id}`
