"""
Dedicated unit tests for ProfileSanitizer edge cases and data normalization.
"""

from app.etl.sanitizer import ProfileSanitizer
from app.models.profile import CanonicalProfile, ExperienceItem


class TestSafeEvalLiteral:
    """Test AST literal evaluation and error recovery."""

    def test_standard_python_list(self):
        val = "['python', 'fastapi', 'docker']"
        res = ProfileSanitizer.safe_eval_literal(val)
        assert res == ["python", "fastapi", "docker"]

    def test_standard_python_dict(self):
        val = "{'name': 'Google', 'founded': 1998}"
        res = ProfileSanitizer.safe_eval_literal(val)
        assert res == {"name": "Google", "founded": 1998}

    def test_json_booleans_and_nulls(self):
        val = "[{'is_active': true, 'role': null, 'graduated': false}]"
        res = ProfileSanitizer.safe_eval_literal(val)
        assert isinstance(res, list)
        assert res[0]["is_active"] is True
        assert res[0]["role"] is None
        assert res[0]["graduated"] is False

    def test_double_wrapped_quotes(self):
        val = '"[\'software\', \'engineering\']"'
        res = ProfileSanitizer.safe_eval_literal(val)
        assert res == ["software", "engineering"]

    def test_unquoted_token_fallback(self):
        val = "[cloud architecture, microservices, kubernetes]"
        res = ProfileSanitizer.safe_eval_literal(val)
        assert "cloud architecture" in res
        assert "microservices" in res

    def test_empty_and_null_literals(self):
        assert ProfileSanitizer.safe_eval_literal("") == []
        assert ProfileSanitizer.safe_eval_literal(None) == []
        assert ProfileSanitizer.safe_eval_literal("None") == []
        assert ProfileSanitizer.safe_eval_literal("null") == []
        assert ProfileSanitizer.safe_eval_literal("[]") == []
        assert ProfileSanitizer.safe_eval_literal("{}", default={}) == {}


class TestSalaryNormalization:
    """Test parsing of different salary expressions."""

    def test_standard_range(self):
        s_min, s_max = ProfileSanitizer.parse_salary_range("85,000-100,000")
        assert s_min == 85000.0
        assert s_max == 100000.0

    def test_k_notation_range(self):
        s_min, s_max = ProfileSanitizer.parse_salary_range("$120k-$150k")
        assert s_min == 120000.0
        assert s_max == 150000.0

    def test_text_range_with_to(self):
        s_min, s_max = ProfileSanitizer.parse_salary_range("90k to 110k")
        assert s_min == 90000.0
        assert s_max == 110000.0

    def test_minimum_threshold(self):
        s_min, s_max = ProfileSanitizer.parse_salary_range("$120,000+")
        assert s_min == 120000.0
        assert s_max is None

        s_min2, s_max2 = ProfileSanitizer.parse_salary_range("Over $100k")
        assert s_min2 == 100000.0
        assert s_max2 is None

    def test_maximum_threshold(self):
        s_min, s_max = ProfileSanitizer.parse_salary_range("Under $60,000")
        assert s_min is None
        assert s_max == 60000.0

        s_min2, s_max2 = ProfileSanitizer.parse_salary_range("Up to 75k")
        assert s_min2 is None
        assert s_max2 == 75000.0

    def test_single_value(self):
        s_min, s_max = ProfileSanitizer.parse_salary_range("$95,000")
        assert s_min == 95000.0
        assert s_max == 95000.0

    def test_invalid_salary(self):
        s_min, s_max = ProfileSanitizer.parse_salary_range("Competitive")
        assert s_min is None
        assert s_max is None


class TestDegreeStandardization:
    """Test educational degree categorization."""

    def test_bachelors_degrees(self):
        assert ProfileSanitizer.standardize_degree("Bachelor of Science") == "Bachelor's"
        assert ProfileSanitizer.standardize_degree("bachelors") == "Bachelor's"
        assert ProfileSanitizer.standardize_degree("B.A. in History") == "Bachelor's"

    def test_masters_degrees(self):
        assert ProfileSanitizer.standardize_degree("Master of Science") == "Master's"
        assert ProfileSanitizer.standardize_degree("MBA") == "Master's"
        assert ProfileSanitizer.standardize_degree("M.S. in CS") == "Master's"

    def test_doctorate_degrees(self):
        assert ProfileSanitizer.standardize_degree("Ph.D. in Computer Science") == "Doctorate / Ph.D."
        assert ProfileSanitizer.standardize_degree("Doctor of Philosophy") == "Doctorate / Ph.D."

    def test_associates_and_certificates(self):
        assert ProfileSanitizer.standardize_degree("Associate of Applied Science") == "Associate's"
        assert ProfileSanitizer.standardize_degree("Certificate in Cloud Architecture") == "Certificate"


class TestExperienceCalculation:
    """Test calculation and fallback of experience years."""

    def test_preserves_existing_inferred_years(self):
        exps = [ExperienceItem(companyName="Acme", title="Dev", startDate="2018", endDate="2022")]
        res = ProfileSanitizer.compute_experience_years(8.5, exps)
        assert res == 8.5

    def test_calculates_years_from_timeline_when_missing(self):
        exps = [
            ExperienceItem(companyName="A", title="Junior", startDate="2015-01", endDate="2018-05"),
            ExperienceItem(companyName="B", title="Senior", startDate="2018-06", endDate="2021-12"),
        ]
        # Spans 2015, 2016, 2017, 2018, 2019, 2020, 2021 -> 7 distinct years
        res = ProfileSanitizer.compute_experience_years(None, exps)
        assert res == 7.0


class TestLocationAndCoordinates:
    """Test geographic coordinate validation and location formatting."""

    def test_valid_coordinates(self):
        coords = ProfileSanitizer.parse_coordinates("37.7749,-122.4194")
        assert coords is not None
        assert coords.lat == 37.7749
        assert coords.lon == -122.4194

    def test_out_of_range_coordinates(self):
        # Latitude cannot exceed 90 degrees
        coords = ProfileSanitizer.parse_coordinates("95.0,20.0")
        assert coords is None

    def test_location_title_casing(self):
        raw = {
            "id": "loc-1",
            "full_name": "Test User",
            "location_name": "austin, texas, united states",
            "location_locality": "austin",
            "location_region": "texas",
            "location_country": "united states",
        }
        profile = ProfileSanitizer.sanitize_record(raw)
        assert profile.location.locality == "Austin"
        assert profile.location.region == "Texas"
        assert profile.location.country == "United States"


class TestUrlAndContactNormalization:
    """Test URL and email sanitization."""

    def test_normalize_url(self):
        assert ProfileSanitizer.normalize_url("linkedin.com/in/test") == "https://linkedin.com/in/test"
        assert ProfileSanitizer.normalize_url("https://already.valid.com") == "https://already.valid.com"
        assert ProfileSanitizer.normalize_url(None) is None

    def test_sanitize_emails_filters_invalid(self):
        raw = "[{'address': 'valid@example.com', 'type': 'personal'}, {'address': 'not-an-email'}]"
        emails, primary = ProfileSanitizer.sanitize_emails(raw)
        assert len(emails) == 1
        assert emails[0].address == "valid@example.com"
        assert primary == "valid@example.com"


class TestShiftedSkillsHealing:
    """Test healing of shifted skills columns containing location fragments."""

    def test_heals_location_in_skills_to_real_interests(self):
        raw = {
            "id": "shift-skill-1",
            "full_name": "Shifted Candidate",
            "skills": "['salt lake city, utah, united states', 'bluffdale, utah, united states']",
            "interests": "['chemical engineering', 'management', 'leadership', 'matlab']",
            "location_names": "['indiana, united states', 'florida, united states']",
        }
        profile = ProfileSanitizer.sanitize_record(raw)
        assert "chemical engineering" in profile.skills
        assert "management" in profile.skills
        assert "leadership" in profile.skills
        assert not any("united states" in s for s in profile.skills)
        assert not any("salt lake" in s for s in profile.skills)

    def test_normalize_skills_filters_geographic_tokens(self):
        raw_skills = [
            "python",
            "'salt lake city",
            "united states'",
            "united states",
            "county",
            "israel",
            "leadership",
            "boca raton, florida, united states",
        ]
        cleaned = ProfileSanitizer.normalize_skills(raw_skills)
        assert cleaned == ["python", "leadership"]

