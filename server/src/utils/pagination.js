
'use strict';

/** Parse pagination query parameters into safe integers. */
function parsePagination(query, { defaultLimit = 20, maxLimit = 100 } = {}) {
  const parsedPage = Number(query.page);
  const parsedLimit = Number(query.limit);
  const validPage =
    Number.isSafeInteger(parsedPage) && parsedPage > 0;

  const validLimit =
    Number.isSafeInteger(parsedLimit) && parsedLimit > 0;

  const limit = validLimit
    ? Math.min(parsedLimit, maxLimit)
    : defaultLimit;

  const maxPage = Math.floor(Number.MAX_SAFE_INTEGER / limit) + 1;

  const page = validPage
    ? Math.min(parsedPage, maxPage)
    : 1;

  return {
    page,
    limit,
    offset: (page - 1) * limit,
  };
}

function paginated(items, total, { page, limit }) {
  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    },
  };
}

module.exports = { parsePagination, paginated };
