export const openapiSpec = {
  openapi: "3.1.0",
  info: {
    title: "LocalAid API",
    version: "1.0.0",
    description:
      "Community help and volunteer coordination platform for Nepal — connecting citizens in need with local volunteers and NGOs.",
    contact: { name: "Bhusan Lamichhane" },
  },
  servers: [{ url: process.env.API_URL || process.env.API_BASE_URL || "http://localhost:4000/api", description: "Development" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    schemas: {
      Error: {
        type: "object",
        properties: {
          error: { type: "string" },
          details: { type: "object" },
        },
      },
      User: {
        type: "object",
        properties: {
          id: { type: "string" },
          displayId: { type: "string" },
          name: { type: "string" },
          email: { type: "string" },
          username: { type: "string" },
          role: {
            type: "string",
            enum: ["citizen", "volunteer", "ngo", "admin", "superadmin"],
          },
          phone: { type: "string" },
          avatar: { type: "string" },
          isVerified: { type: "boolean" },
          location: {
            type: "object",
            properties: {
              lat: { type: "number" },
              lng: { type: "number" },
              address: { type: "string" },
              district: { type: "string" },
            },
          },
          skills: { type: "array", items: { type: "string" } },
          completedTaskCount: { type: "integer" },
          totalHoursContributed: { type: "integer" },
          rating: { type: "number" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      LoginRequest: {
        type: "object",
        properties: {
          email: { type: "string", format: "email" },
          username: { type: "string" },
          password: { type: "string" },
        },
        required: ["password"],
      },
      LoginResponse: {
        type: "object",
        properties: {
          token: { type: "string" },
          user: { $ref: "#/components/schemas/User" },
        },
      },
      RegisterRequest: {
        type: "object",
        properties: {
          name: { type: "string" },
          email: { type: "string", format: "email" },
          username: { type: "string" },
          password: { type: "string" },
          role: {
            type: "string",
            enum: ["citizen", "volunteer", "ngo", "admin", "superadmin"],
          },
        },
        required: ["name", "email", "password"],
      },
      Request: {
        type: "object",
        properties: {
          id: { type: "string" },
          citizenId: { type: "string" },
          citizenName: { type: "string" },
          title: { type: "string" },
          description: { type: "string" },
          category: { type: "string" },
          urgency: { type: "integer", minimum: 1, maximum: 5 },
          status: {
            type: "string",
            enum: [
              "submitted",
              "accepted",
              "in_progress",
              "completed",
              "cancelled",
            ],
          },
          district: { type: "string" },
          location: {
            type: "object",
            properties: {
              address: { type: "string" },
              district: { type: "string" },
              lat: { type: "number" },
              lng: { type: "number" },
            },
          },
          assignedVolunteerId: { type: "string" },
          assignedNgoId: { type: "string" },
          timeline: {
            type: "array",
            items: {
              type: "object",
              properties: {
                status: { type: "string" },
                timestamp: { type: "string", format: "date-time" },
                note: { type: "string" },
              },
            },
          },
          photos: { type: "array", items: { type: "string" } },
          citizenRating: { type: "number" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      Campaign: {
        type: "object",
        properties: {
          id: { type: "string" },
          ngoId: { type: "string" },
          ngoName: { type: "string" },
          title: { type: "string" },
          description: { type: "string" },
          category: { type: "string" },
          district: { type: "string" },
          status: {
            type: "string",
            enum: [
              "draft",
              "published",
              "ongoing",
              "active",
              "FINISHED",
              "completed",
            ],
          },
          eventDate: { type: "string", format: "date" },
          maxVolunteers: { type: "integer" },
          registeredCount: { type: "integer" },
          location: {
            type: "object",
            properties: {
              address: { type: "string" },
              district: { type: "string" },
              lat: { type: "number" },
              lng: { type: "number" },
            },
          },
          tags: { type: "array", items: { type: "string" } },
          participants: {
            type: "array",
            items: {
              type: "object",
              properties: {
                userId: { type: "string" },
                name: { type: "string" },
                role: { type: "string" },
                joinedAt: { type: "string", format: "date-time" },
              },
            },
          },
          photos: { type: "array", items: { type: "string" } },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      Notification: {
        type: "object",
        properties: {
          id: { type: "string" },
          userId: { type: "string" },
          type: {
            type: "string",
            enum: ["status_update", "assignment", "campaign", "system"],
          },
          title: { type: "string" },
          message: { type: "string" },
          read: { type: "boolean" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      Dashboard: {
        type: "object",
        properties: {
          totalCitizens: { type: "integer" },
          totalVolunteers: { type: "integer" },
          totalNgoAdmins: { type: "integer" },
          totalRequests: { type: "integer" },
          totalCampaigns: { type: "integer" },
          pendingRequests: { type: "integer" },
          resolvedRequests: { type: "integer" },
          activeCampaigns: { type: "integer" },
          completedCampaigns: { type: "integer" },
        },
      },
      PaginatedResponse: {
        type: "object",
        properties: {
          data: { type: "array", items: { type: "object" } },
          meta: {
            type: "object",
            properties: {
              total: { type: "integer" },
              page: { type: "integer" },
              limit: { type: "integer" },
              totalPages: { type: "integer" },
            },
          },
        },
      },
    },
  },
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Health check",
        responses: {
          "200": {
            description: "Server status",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: { type: "string" },
                    serverTime: { type: "string" },
                    mongodb: { type: "object" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/healthz": {
      get: {
        tags: ["Health"],
        summary: "Simple health check",
        responses: { "200": { description: "OK" } },
      },
    },
    "/auth/register": {
      post: {
        tags: ["Authentication"],
        summary: "Register a new user",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/RegisterRequest" },
            },
          },
        },
        responses: {
          "201": {
            description: "User registered",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/LoginResponse" },
              },
            },
          },
          "400": { description: "Validation error" },
          "409": { description: "User already exists" },
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Authentication"],
        summary: "Login with email or username",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/LoginRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "Login successful",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/LoginResponse" },
              },
            },
          },
          "400": { description: "Validation error" },
          "401": { description: "Invalid credentials" },
        },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Authentication"],
        summary: "Logout (stateless — client discards token)",
        responses: { "200": { description: "Logged out" } },
      },
    },
    "/users": {
      get: {
        tags: ["Users"],
        summary: "List users (admin/ngo only)",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "role", in: "query", schema: { type: "string" } },
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
        ],
        responses: {
          "200": {
            description: "Paginated user list",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PaginatedResponse" },
              },
            },
          },
        },
      },
      post: {
        tags: ["Users"],
        summary: "Create user (admin/ngo only)",
        security: [{ bearerAuth: [] }],
        responses: {
          "201": { description: "User created" },
          "400": { description: "Validation error" },
          "409": { description: "User already exists" },
        },
      },
    },
    "/users/profile": {
      get: {
        tags: ["Users"],
        summary: "Get own profile",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "User profile",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/User" },
              },
            },
          },
        },
      },
      put: {
        tags: ["Users"],
        summary: "Update own profile",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Profile updated" } },
      },
    },
    "/users/change-password": {
      post: {
        tags: ["Users"],
        summary: "Change password",
        security: [{ bearerAuth: [] }],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  currentPassword: { type: "string" },
                  newPassword: { type: "string", minLength: 6 },
                },
                required: ["currentPassword", "newPassword"],
              },
            },
          },
        },
        responses: { "200": { description: "Password changed" } },
      },
    },
    "/users/avatar": {
      post: {
        tags: ["Users"],
        summary: "Upload profile avatar",
        security: [{ bearerAuth: [] }],
        requestBody: {
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: { avatar: { type: "string", format: "binary" } },
              },
            },
          },
        },
        responses: { "200": { description: "Avatar uploaded" } },
      },
    },
    "/users/{id}": {
      get: {
        tags: ["Users"],
        summary: "Get user by ID",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": { description: "User found" },
          "404": { description: "User not found" },
        },
      },
      put: {
        tags: ["Users"],
        summary: "Update user (superadmin only)",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "User updated" } },
      },
      delete: {
        tags: ["Users"],
        summary: "Delete user (superadmin only)",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "User deleted" } },
      },
    },
    "/requests": {
      get: {
        tags: ["Requests"],
        summary: "List help requests (role-based)",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "status", in: "query", schema: { type: "string" } },
          { name: "category", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
        ],
        responses: {
          "200": {
            description: "Paginated requests",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PaginatedResponse" },
              },
            },
          },
        },
      },
      post: {
        tags: ["Requests"],
        summary: "Create a help request",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  description: { type: "string" },
                  category: { type: "string" },
                  urgency: { type: "integer", minimum: 1, maximum: 5 },
                  location: {
                    type: "object",
                    properties: {
                      address: { type: "string" },
                      district: { type: "string" },
                      lat: { type: "number" },
                      lng: { type: "number" },
                    },
                  },
                },
                required: ["title", "description", "category"],
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Request created",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Request" },
              },
            },
          },
          "400": { description: "Validation error" },
        },
      },
    },
    "/requests/{id}": {
      get: {
        tags: ["Requests"],
        summary: "Get request by ID",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": { description: "Request found" },
          "404": { description: "Request not found" },
        },
      },
      put: {
        tags: ["Requests"],
        summary: "Update request (role-based)",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "Request updated" } },
      },
      delete: {
        tags: ["Requests"],
        summary: "Delete request (superadmin only)",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "Request deleted" } },
      },
    },
    "/campaigns": {
      get: {
        tags: ["Campaigns"],
        summary: "List campaigns (role-based)",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "status", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
        ],
        responses: {
          "200": {
            description: "Paginated campaigns",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PaginatedResponse" },
              },
            },
          },
        },
      },
      post: {
        tags: ["Campaigns"],
        summary: "Create campaign (ngo/admin only)",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  description: { type: "string" },
                  category: { type: "string" },
                  district: { type: "string" },
                  eventDate: { type: "string", format: "date" },
                  maxVolunteers: { type: "integer" },
                },
                required: ["title", "description", "category", "district"],
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Campaign created",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Campaign" },
              },
            },
          },
        },
      },
    },
    "/campaigns/joined": {
      get: {
        tags: ["Campaigns"],
        summary: "List campaigns joined by current user",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Joined campaigns" } },
      },
    },
    "/campaigns/{id}": {
      get: {
        tags: ["Campaigns"],
        summary: "Get campaign by ID",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": { description: "Campaign found" },
          "404": { description: "Campaign not found" },
        },
      },
      put: {
        tags: ["Campaigns"],
        summary: "Update campaign (own NGO or superadmin)",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "Campaign updated" } },
      },
      delete: {
        tags: ["Campaigns"],
        summary: "Delete campaign (superadmin only)",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "Campaign deleted" } },
      },
    },
    "/campaigns/{id}/join": {
      post: {
        tags: ["Campaigns"],
        summary: "Join a campaign (citizen/volunteer only)",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": { description: "Joined successfully" },
          "400": { description: "Campaign not open" },
          "404": { description: "Campaign not found" },
          "409": { description: "Already joined or full" },
        },
      },
    },
    "/campaigns/{id}/participants": {
      get: {
        tags: ["Campaigns"],
        summary: "Get campaign participants with task stats",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "Participants list" } },
      },
    },
    "/volunteers": {
      get: {
        tags: ["Campaigns"],
        summary: "List all volunteers",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Volunteer list",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    data: {
                      type: "array",
                      items: { $ref: "#/components/schemas/User" },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/notifications": {
      get: {
        tags: ["Notifications"],
        summary: "Get user notifications",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "limit", in: "query", schema: { type: "integer" } },
          { name: "skip", in: "query", schema: { type: "integer" } },
        ],
        responses: {
          "200": {
            description: "Notification list",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/Notification" },
                },
              },
            },
          },
        },
      },
    },
    "/notifications/{id}": {
      put: {
        tags: ["Notifications"],
        summary: "Mark notification as read",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": { description: "Notification updated" },
          "404": { description: "Not found" },
        },
      },
    },
    "/dashboard": {
      get: {
        tags: ["Dashboard"],
        summary: "Role-based dashboard stats",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Dashboard data",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Dashboard" },
              },
            },
          },
        },
      },
    },
    "/admin/campaign-participants": {
      get: {
        tags: ["Admin"],
        summary: "Campaign participant engagement (ngo/admin)",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "page", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "role", in: "query", schema: { type: "string" } },
          { name: "campaignId", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": { description: "Paginated participant list" } },
      },
    },
    "/admin/request-engagement": {
      get: {
        tags: ["Admin"],
        summary: "Request engagement analytics (ngo/admin)",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "page", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "status", in: "query", schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Paginated request engagement data" },
        },
      },
    },
    "/admin/tasks/stats": {
      get: {
        tags: ["Admin"],
        summary: "Task statistics (ngo/admin)",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Task stats" } },
      },
    },
    "/admin/tasks/completion-metrics": {
      get: {
        tags: ["Admin"],
        summary: "Completion metrics & category breakdown",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Completion metrics" } },
      },
    },
    "/admin/users/{id}/profile": {
      get: {
        tags: ["Admin"],
        summary: "User profile with stats (ngo/admin)",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "User profile + stats" } },
      },
    },
  },
  tags: [
    { name: "Health", description: "Health check endpoints" },
    { name: "Authentication", description: "Auth endpoints" },
    { name: "Users", description: "User management" },
    { name: "Requests", description: "Help request CRUD" },
    { name: "Campaigns", description: "Campaign management" },
    { name: "Notifications", description: "Notification endpoints" },
    { name: "Dashboard", description: "Dashboard statistics" },
    { name: "Admin", description: "Admin engagement tools" },
  ],
};
