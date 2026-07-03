"""Phase 6: Terraform module generation and (mock) plan review.

Generates Terraform module code from a natural-language prompt using
templates, produces mock `terraform validate`/`terraform plan` output, and
attaches cost and security warnings. The professional flow is:

    prompt -> module code -> validate -> plan -> human review -> approval

There is NO apply step in this platform. Approved plans are meant to be
committed to Git and applied through a PR-based pipeline, never directly.
"""

import re

from sqlmodel import Session

from app.models.terraform import TerraformPlan, TerraformPlanStatus

_S3_TEMPLATE = '''variable "bucket_name" {{
  type        = string
  description = "Globally unique bucket name"
}}

resource "aws_s3_bucket" "{name}" {{
  bucket = var.bucket_name

  tags = {{
    ManagedBy = "ai-sre-cloudops-platform"
  }}
}}

resource "aws_s3_bucket_versioning" "{name}" {{
  bucket = aws_s3_bucket.{name}.id
  versioning_configuration {{
    status = "Enabled"
  }}
}}

resource "aws_s3_bucket_server_side_encryption_configuration" "{name}" {{
  bucket = aws_s3_bucket.{name}.id
  rule {{
    apply_server_side_encryption_by_default {{
      sse_algorithm = "aws:kms"
    }}
  }}
}}

resource "aws_s3_bucket_public_access_block" "{name}" {{
  bucket                  = aws_s3_bucket.{name}.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}}
'''

_VPC_TEMPLATE = '''variable "cidr_block" {{
  type    = string
  default = "10.0.0.0/16"
}}

resource "aws_vpc" "{name}" {{
  cidr_block           = var.cidr_block
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = {{
    Name      = "{name}"
    ManagedBy = "ai-sre-cloudops-platform"
  }}
}}

resource "aws_subnet" "{name}_private_a" {{
  vpc_id            = aws_vpc.{name}.id
  cidr_block        = cidrsubnet(var.cidr_block, 8, 1)
  availability_zone = "eu-central-1a"
}}

resource "aws_subnet" "{name}_private_b" {{
  vpc_id            = aws_vpc.{name}.id
  cidr_block        = cidrsubnet(var.cidr_block, 8, 2)
  availability_zone = "eu-central-1b"
}}
'''

_EC2_TEMPLATE = '''variable "instance_type" {{
  type    = string
  default = "t3.medium"
}}

resource "aws_instance" "{name}" {{
  ami           = data.aws_ami.al2023.id
  instance_type = var.instance_type

  root_block_device {{
    encrypted = true
  }}

  tags = {{
    Name      = "{name}"
    ManagedBy = "ai-sre-cloudops-platform"
  }}
}}

data "aws_ami" "al2023" {{
  most_recent = true
  owners      = ["amazon"]
  filter {{
    name   = "name"
    values = ["al2023-ami-*-x86_64"]
  }}
}}
'''


def _slug(prompt: str) -> str:
    words = re.findall(r"[a-z0-9]+", prompt.lower())[:4]
    return "_".join(words) or "generated_module"


def generate_plan(session: Session, workspace_id: int, prompt: str, created_by: str) -> TerraformPlan:
    lowered = prompt.lower()
    name = _slug(prompt)

    cost_warnings: list[str] = []
    security_warnings: list[str] = []

    if "bucket" in lowered or "s3" in lowered:
        code = _S3_TEMPLATE.format(name=name)
        resources = ["aws_s3_bucket", "aws_s3_bucket_versioning",
                     "aws_s3_bucket_server_side_encryption_configuration", "aws_s3_bucket_public_access_block"]
        cost_warnings.append("S3 storage and KMS request costs scale with usage; enable lifecycle rules for old versions.")
    elif "vpc" in lowered or "network" in lowered:
        code = _VPC_TEMPLATE.format(name=name)
        resources = ["aws_vpc", "aws_subnet (x2)"]
        security_warnings.append("No internet gateway or NAT is defined — add them deliberately, not by default.")
    elif "instance" in lowered or "ec2" in lowered or "server" in lowered or "vm" in lowered:
        code = _EC2_TEMPLATE.format(name=name)
        resources = ["aws_instance", "data.aws_ami"]
        cost_warnings.append("t3.medium runs ~$30/month if left running 24/7 in eu-central-1.")
        security_warnings.append("No security group is attached in this module — traffic rules must be reviewed explicitly.")
    else:
        code = _S3_TEMPLATE.format(name=name)
        resources = ["aws_s3_bucket (default template)"]
        security_warnings.append("Prompt did not match a known template; a default S3 module was generated. Review carefully.")

    validate_output = "[MOCK] terraform validate\nSuccess! The configuration is valid.\n(No real terraform binary was executed.)"
    plan_lines = "\n".join(f"  + {r} will be created" for r in resources)
    plan_output = (
        "[MOCK] terraform plan\n"
        f"{plan_lines}\n\n"
        f"Plan: {len(resources)} to add, 0 to change, 0 to destroy.\n"
        "(No real terraform binary was executed and no state was read or written.)"
    )

    security_warnings.append(
        "This platform never runs 'terraform apply'. Commit the module to Git and apply via a reviewed PR pipeline."
    )

    plan = TerraformPlan(
        workspace_id=workspace_id,
        prompt=prompt,
        module_name=name,
        terraform_code=code,
        validate_output=validate_output,
        plan_output=plan_output,
        cost_warnings=cost_warnings,
        security_warnings=security_warnings,
        status=TerraformPlanStatus.awaiting_review,
        created_by=created_by,
    )
    session.add(plan)
    session.commit()
    session.refresh(plan)
    return plan
