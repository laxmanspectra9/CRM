// src/config/constants.js

// User roles
const USER_ROLES = {
    ADMIN: 'admin',
    MANAGER: 'manager',
    SALES_REP: 'sales_rep'
};

// Lead status
const LEAD_STATUS = {
    NEW: 'new',
    CONTACTED: 'contacted',
    QUALIFIED: 'qualified',
    UNQUALIFIED: 'unqualified',
    CONVERTED: 'converted'
};

// Lead sources
const LEAD_SOURCES = {
    WEBSITE: 'website',
    REFERRAL: 'referral',
    SOCIAL_MEDIA: 'social_media',
    COLD_CALL: 'cold_call',
    EMAIL_CAMPAIGN: 'email_campaign',
    TRADE_SHOW: 'trade_show',
    ADVERTISEMENT: 'advertisement',
    OTHER: 'other'
};

// Deal stages
const DEAL_STAGES = {
    QUALIFICATION: 'qualification',
    PROPOSAL: 'proposal',
    NEGOTIATION: 'negotiation',
    CLOSED_WON: 'closed_won',
    CLOSED_LOST: 'closed_lost'
};

// Deal stage probabilities
const DEAL_STAGE_PROBABILITIES = {
    qualification: 20,
    proposal: 50,
    negotiation: 75,
    closed_won: 100,
    closed_lost: 0
};

// Task priorities
const TASK_PRIORITIES = {
    LOW: 'low',
    MEDIUM: 'medium',
    HIGH: 'high',
    URGENT: 'urgent'
};

// Task status
const TASK_STATUS = {
    PENDING: 'pending',
    IN_PROGRESS: 'in_progress',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled'
};

// Interaction types
const INTERACTION_TYPES = {
    CALL: 'call',
    EMAIL: 'email',
    MEETING: 'meeting',
    NOTE: 'note',
    TASK: 'task'
};

// Company sizes
const COMPANY_SIZES = {
    STARTUP: '1-10',
    SMALL: '11-50',
    MEDIUM: '51-200',
    LARGE: '201-1000',
    ENTERPRISE: '1000+'
};

// Company status
const COMPANY_STATUS = {
    ACTIVE: 'active',
    INACTIVE: 'inactive',
    PROSPECT: 'prospect',
    CUSTOMER: 'customer',
    CHURNED: 'churned'
};

// Contact status
const CONTACT_STATUS = {
    ACTIVE: 'active',
    INACTIVE: 'inactive'
};

// Activity types for audit log
const ACTIVITY_TYPES = {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    LOGIN: 'login',
    LOGOUT: 'logout',
    EXPORT: 'export',
    IMPORT: 'import'
};

// Entity types
const ENTITY_TYPES = {
    LEAD: 'lead',
    CONTACT: 'contact',
    COMPANY: 'company',
    DEAL: 'deal',
    TASK: 'task',
    USER: 'user'
};

// Pagination defaults
const PAGINATION = {
    DEFAULT_PAGE: 1,
    DEFAULT_LIMIT: 20,
    MAX_LIMIT: 100
};

module.exports = {
    USER_ROLES,
    LEAD_STATUS,
    LEAD_SOURCES,
    DEAL_STAGES,
    DEAL_STAGE_PROBABILITIES,
    TASK_PRIORITIES,
    TASK_STATUS,
    INTERACTION_TYPES,
    COMPANY_SIZES,
    COMPANY_STATUS,
    CONTACT_STATUS,
    ACTIVITY_TYPES,
    ENTITY_TYPES,
    PAGINATION
};
