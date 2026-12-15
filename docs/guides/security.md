---
sidebar_position: 5
description: How Tantilium CloudRunner authenticates users and services, authorizes every request, isolates tenants, and how to harden an installation.
---

# Security Guide

This guide describes Tantilium CloudRunner's security model: how people and services authenticate, how every request is authorized and how tenants are isolated. It ends with a hardening checklist.

## Authentication

<Screenshot name="sign-in" alt="The sign-in page" />

### Users

[auth-service](../services/auth-service.md) is Tantilium CloudRunner's identity provider. Users can sign in with:

- **Email and password**, with optional time-based one-time passwords (TOTP) for multi-factor authentication;
- **Google** or **GitHub**;
- **Your organization's single sign-on**: any OpenID Connect provider (Okta, Microsoft Entra ID, Keycloak, Auth0…) or SAML 2.0.

For OIDC sign-ins, auth-service validates the ID token signature against the provider's published keys, and checks the issuer, audience and expiry.

A successful sign-in returns a short-lived **access token** and a **refresh token**. The access token is a JWT signed with auth-service's private key; services verify it with the published public keys, so no service can mint tokens. It carries the user's ID, `user_type` and `tenant_id`, and the dashboard refreshes it automatically.

### Single sign-on for your organization

Tenant administrators can connect their organization's identity provider under **Settings → Single Sign-On**:

1. Choose **OIDC** or **SAML 2.0**.
2. Enter your provider's details (issuer URL and client credentials, or SAML metadata).
3. Map your provider's groups to Tantilium CloudRunner (TCR) roles.
4. Optionally **require SSO** so members cannot sign in with a password.

### Access tokens

For scripts and CI pipelines, users create **personal access tokens** in **Settings → Access Tokens**. Each token has scopes (for example *read*, *deploy* or *actions*) and an expiry, acts with the permissions of the user who created it, and can be revoked at any time.

### Services

Services authenticate to each other with the **OAuth2 client-credentials** flow: each service has its own identity in auth-service, obtains short-lived tokens with only the scopes it needs, and presents them on every call. When a service acts on behalf of a user or tenant (for example, agent-runtime running an agent for a tenant), the token carries that tenant, so every downstream check applies.

Inside the cluster, traffic between services is encrypted with **mutual TLS**, using certificates issued by an internal cert-manager CA and rotated automatically.

## Authorization

**Every** TCR API requires authentication, and every request is authorized. Apart from health checks and the sign-in flow itself, no endpoint can be reached anonymously.

### Role-based access control

Permissions are grouped into roles and assigned to users and groups:

| Built-in role | Scope | Can… |
| --- | --- | --- |
| **Super Admin** | Platform | Everything, across all tenants. |
| **Platform Operator** | Platform | Operate clusters and nodes and view all tenants, without changing platform settings. |
| **Tenant Admin** | Tenant | Manage the tenant's members, CloudSpaces and settings. |
| **Developer** | Tenant | Deploy and manage apps, pipelines and CloudSpaces. |
| **Viewer** | Tenant | Read-only access to the tenant's resources. |

<Screenshot name="permissions" alt="Granting permissions to a role in Settings" />

Create custom roles in **Settings → Permissions** by combining individual permissions, for example a *Responder* role that can approve actions and manage incidents but not deploy.

Write actions such as approving actions, rolling back, draining nodes and approving scaling decisions require explicit permissions. Members of a tenant can read its workflow runs, pipelines and models; every change needs its own permission:

| Permission | Allows |
| --- | --- |
| `workflows:execute` | Retry, stop and terminate workflow runs. |
| `data-pipelines:write` · `:execute` · `:delete` | Change, run and delete [data pipelines](../platform/data-pipelines.md). |
| `ml-pipelines:write` · `:execute` · `:delete` | The same for [ML pipelines](../platform/ml-pipelines.md). |
| `models:promote` | Deploy, roll back, archive and approve model versions, and reveal model endpoint tokens. |

Tenant Admins hold all of them by default, and a super admin can grant any of them to other roles. AI agents and access tokens act **as** a user and never exceed that user's permissions.

### Tenant isolation

Tenant data is isolated at every layer:

- **Storage**: tenant-owned records carry a `tenant_id`, and every query filters on the tenant from the caller's verified token, never on a value supplied by the client.
- **Kubernetes**: each tenant's workloads run in their own vCluster (see [Multi-Tenancy](../platform/multi-tenancy.md#how-isolation-works)).
- **Network**: network policies confine each tenant's traffic, and tenant pods cannot reach the cloud metadata service.
- **AI**: tools re-check that each requested resource belongs to the caller's tenant, and each tenant has its own App Advisor.

## Protecting the platform

<Screenshot name="security" alt="The Security Posture dashboard" />

### The dashboard's API gateway

The dashboard's server-side proxy forwards requests only to allowlisted service hostnames, which prevents server-side request forgery, and does not expose backend URLs or credentials to the browser.

### Rate limiting

Sign-in, registration and password-reset attempts are rate-limited per account and per client, and every API enforces per-endpoint limits to protect against abuse and runaway clients.

### Webhooks and integrations

Incoming webhooks are verified by signature (see [Webhooks](../api/webhooks.md)), and integration credentials are scoped to a single pipeline or integration.

### Audit log

Every sign-in, permission change, configuration change and write action, including those taken by AI agents, is recorded in the audit log (**Settings → Audit Log**) with who did it, when and from where. Export it to your SIEM with the audit webhook.

### Secrets

Sensitive configuration is stored as Sealed Secrets in Git, and user-managed credentials are encrypted at rest by auth-service. See [Configuration: where secrets live](./configuration.md#where-secrets-live).

## Hardening checklist

- [ ] Change the first administrator's password and enable MFA.
- [ ] Connect your identity provider and **require SSO** for your organization.
- [ ] Give people the least-privileged role that works; use custom roles for specialist duties.
- [ ] Review the [agent policy](../agentic-ai/policy-and-approvals.md): each agent's autonomy, and the namespaces agents may never change.
- [ ] Set expiries on access tokens and rotate CI tokens regularly.
- [ ] Rotate sealed secrets (database, signing keys) on a schedule.
- [ ] Route critical alerts to your on-call tool (see [Monitoring](./monitoring.md#alerting)).
- [ ] Forward the audit log to your SIEM.
- [ ] Keep TCR up to date. An upgrade is a Git commit.

## Next steps

- **[auth-service](../services/auth-service.md)**: the identity provider in detail.
- **[Security services](../services/security.mdx)**: vulnerability scanning and compliance.
- **[Advanced configuration](./advanced-config.md)**: resources and availability.
