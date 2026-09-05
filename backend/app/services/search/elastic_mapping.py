"""
Elasticsearch 8.x Index Configuration and Schema Mapping.

Configures analyzers, token filters, edge_ngram typeahead autocomplete,
lowercase normalizers, and multi-field properties for LinkedIn profiles.

Documentation references:
- Elasticsearch Analysis: https://www.elastic.co/guide/en/elasticsearch/reference/current/analysis.html
- Edge n-gram token filter: https://www.elastic.co/guide/en/elasticsearch/reference/current/analysis-edgengram-tokenfilter.html
- Multi-fields: https://www.elastic.co/guide/en/elasticsearch/reference/current/multi-fields.html
"""

from typing import Any, Dict

ELASTICSEARCH_INDEX_SETTINGS: Dict[str, Any] = {
    "settings": {
        "number_of_shards": 1,
        "number_of_replicas": 0,
        "analysis": {
            "filter": {
                "autocomplete_filter": {
                    "type": "edge_ngram",
                    "min_gram": 2,
                    "max_gram": 20,
                },
            },
            "normalizer": {
                "lowercase_normalizer": {
                    "type": "custom",
                    "char_filter": [],
                    "filter": ["lowercase", "asciifolding"],
                }
            },
            "analyzer": {
                "profile_text_analyzer": {
                    "type": "custom",
                    "tokenizer": "standard",
                    "filter": ["lowercase", "asciifolding"],
                },
                "autocomplete_index_analyzer": {
                    "type": "custom",
                    "tokenizer": "standard",
                    "filter": ["lowercase", "asciifolding", "autocomplete_filter"],
                },
                "autocomplete_search_analyzer": {
                    "type": "custom",
                    "tokenizer": "standard",
                    "filter": ["lowercase", "asciifolding"],
                },
            },
        },
    },
    "mappings": {
        "properties": {
            "id": {"type": "keyword"},
            "full_name": {
                "type": "text",
                "analyzer": "profile_text_analyzer",
                "fields": {
                    "keyword": {
                        "type": "keyword",
                        "normalizer": "lowercase_normalizer",
                    },
                    "autocomplete": {
                        "type": "text",
                        "analyzer": "autocomplete_index_analyzer",
                        "search_analyzer": "autocomplete_search_analyzer",
                    },
                },
            },
            "first_name": {
                "type": "text",
                "analyzer": "profile_text_analyzer",
                "fields": {
                    "keyword": {"type": "keyword", "normalizer": "lowercase_normalizer"}
                },
            },
            "last_name": {
                "type": "text",
                "analyzer": "profile_text_analyzer",
                "fields": {
                    "keyword": {"type": "keyword", "normalizer": "lowercase_normalizer"}
                },
            },
            "gender": {"type": "keyword", "normalizer": "lowercase_normalizer"},
            "linkedin_url": {"type": "keyword"},
            "linkedin_username": {"type": "keyword"},
            "linkedin_connections": {"type": "float"},
            "primary_email": {"type": "keyword"},
            "emails": {
                "type": "nested",
                "properties": {
                    "address": {"type": "keyword"},
                    "type": {"type": "keyword"},
                },
            },
            "phone_numbers": {"type": "keyword"},
            "primary_job_title": {
                "type": "text",
                "analyzer": "profile_text_analyzer",
                "fields": {
                    "keyword": {
                        "type": "keyword",
                        "normalizer": "lowercase_normalizer",
                    },
                    "autocomplete": {
                        "type": "text",
                        "analyzer": "autocomplete_index_analyzer",
                        "search_analyzer": "autocomplete_search_analyzer",
                    },
                },
            },
            "primary_job_role": {
                "type": "keyword",
                "normalizer": "lowercase_normalizer",
            },
            "primary_job_levels": {
                "type": "keyword",
                "normalizer": "lowercase_normalizer",
            },
            "primary_company_name": {
                "type": "text",
                "analyzer": "profile_text_analyzer",
                "fields": {
                    "keyword": {
                        "type": "keyword",
                        "normalizer": "lowercase_normalizer",
                    },
                    "autocomplete": {
                        "type": "text",
                        "analyzer": "autocomplete_index_analyzer",
                        "search_analyzer": "autocomplete_search_analyzer",
                    },
                },
            },
            "primary_company_industry": {
                "type": "text",
                "analyzer": "profile_text_analyzer",
                "fields": {
                    "keyword": {
                        "type": "keyword",
                        "normalizer": "lowercase_normalizer",
                    }
                },
            },
            "primary_company_size": {"type": "keyword"},
            "inferred_years_experience": {"type": "float"},
            "experience_tier": {"type": "keyword"},
            "inferred_salary_range": {"type": "keyword"},
            "salary_min": {"type": "float"},
            "salary_max": {"type": "float"},
            "skills": {
                "type": "keyword",
                "normalizer": "lowercase_normalizer",
                "fields": {
                    "autocomplete": {
                        "type": "text",
                        "analyzer": "autocomplete_index_analyzer",
                        "search_analyzer": "autocomplete_search_analyzer",
                    }
                },
            },
            "skills_normalized": {"type": "keyword"},
            "interests": {
                "type": "keyword",
                "normalizer": "lowercase_normalizer",
            },
            "summary": {
                "type": "text",
                "analyzer": "profile_text_analyzer",
            },
            "experiences": {
                "type": "nested",
                "properties": {
                    "company_name": {
                        "type": "text",
                        "analyzer": "profile_text_analyzer",
                        "fields": {
                            "keyword": {
                                "type": "keyword",
                                "normalizer": "lowercase_normalizer",
                            }
                        },
                    },
                    "title": {
                        "type": "text",
                        "analyzer": "profile_text_analyzer",
                        "fields": {
                            "keyword": {
                                "type": "keyword",
                                "normalizer": "lowercase_normalizer",
                            }
                        },
                    },
                    "is_primary": {"type": "boolean"},
                    "start_date": {"type": "keyword"},
                    "end_date": {"type": "keyword"},
                    "location": {
                        "type": "keyword",
                        "normalizer": "lowercase_normalizer",
                    },
                    "summary": {
                        "type": "text",
                        "analyzer": "profile_text_analyzer",
                    },
                },
            },
            "education": {
                "type": "nested",
                "properties": {
                    "school_name": {
                        "type": "text",
                        "analyzer": "profile_text_analyzer",
                        "fields": {
                            "keyword": {
                                "type": "keyword",
                                "normalizer": "lowercase_normalizer",
                            }
                        },
                    },
                    "degrees": {
                        "type": "keyword",
                        "normalizer": "lowercase_normalizer",
                    },
                    "majors": {
                        "type": "keyword",
                        "normalizer": "lowercase_normalizer",
                    },
                    "start_date": {"type": "keyword"},
                    "end_date": {"type": "keyword"},
                    "gpa": {"type": "keyword"},
                },
            },
            "languages": {
                "type": "keyword",
                "normalizer": "lowercase_normalizer",
            },
            "certifications": {
                "type": "keyword",
                "normalizer": "lowercase_normalizer",
            },
            "location": {
                "properties": {
                    "formatted": {
                        "type": "text",
                        "fields": {
                            "autocomplete": {
                                "type": "text",
                                "analyzer": "autocomplete_index_analyzer",
                                "search_analyzer": "autocomplete_search_analyzer",
                            }
                        },
                    },
                    "locality": {
                        "type": "keyword",
                        "normalizer": "lowercase_normalizer",
                    },
                    "metro": {
                        "type": "keyword",
                        "normalizer": "lowercase_normalizer",
                    },
                    "region": {
                        "type": "keyword",
                        "normalizer": "lowercase_normalizer",
                    },
                    "country": {
                        "type": "keyword",
                        "normalizer": "lowercase_normalizer",
                    },
                    "continent": {
                        "type": "keyword",
                        "normalizer": "lowercase_normalizer",
                    },
                    "coordinates": {"type": "geo_point"},
                }
            },
            "search_blob": {
                "type": "text",
                "analyzer": "profile_text_analyzer",
            },
            "last_updated": {"type": "keyword"},
        }
    },
}
